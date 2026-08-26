"""
model.py
Treina um classificador binário: "o preço vai estar mais alto daqui a
HORIZON_DAYS pregões?" (1 = sim / 0 = não), sempre respeitando a ordem
temporal (sem embaralhar treino/teste, senão vaza informação do futuro).
"""

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score, roc_auc_score
from sklearn.preprocessing import StandardScaler

import config
from features import FEATURE_COLUMNS


def time_split(df: pd.DataFrame, test_size: float = None):
    test_size = test_size or config.TEST_SIZE
    n = len(df)
    split_idx = int(n * (1 - test_size))
    train, test = df.iloc[:split_idx], df.iloc[split_idx:]
    return train, test


def train_model(feat_df: pd.DataFrame, model_type: str = "random_forest"):
    train, test = time_split(feat_df)

    X_train, y_train = train[FEATURE_COLUMNS], train["target"]
    X_test, y_test = test[FEATURE_COLUMNS], test["target"]

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    if model_type == "logistic":
        clf = LogisticRegression(max_iter=1000, random_state=config.RANDOM_STATE)
    else:
        clf = RandomForestClassifier(
            n_estimators=300,
            max_depth=5,
            min_samples_leaf=10,
            random_state=config.RANDOM_STATE,
            n_jobs=-1,
        )

    clf.fit(X_train_s, y_train)

    proba_test = clf.predict_proba(X_test_s)[:, 1]
    pred_test = (proba_test >= 0.5).astype(int)

    metrics = {
        "accuracy": accuracy_score(y_test, pred_test),
        "precision": precision_score(y_test, pred_test, zero_division=0),
        "recall": recall_score(y_test, pred_test, zero_division=0),
        "roc_auc": roc_auc_score(y_test, proba_test) if y_test.nunique() > 1 else float("nan"),
        "baseline_positive_rate": y_test.mean(),
        "n_train": len(train),
        "n_test": len(test),
    }

    if hasattr(clf, "feature_importances_"):
        importances = dict(zip(FEATURE_COLUMNS, clf.feature_importances_))
    else:
        importances = dict(zip(FEATURE_COLUMNS, np.abs(clf.coef_[0])))
    importances = dict(sorted(importances.items(), key=lambda kv: -kv[1]))

    joblib.dump({"model": clf, "scaler": scaler}, config.MODEL_PATH)

    return {
        "clf": clf,
        "scaler": scaler,
        "metrics": metrics,
        "importances": importances,
        "test_df": test.assign(pred_proba=proba_test, pred=pred_test),
    }


def predict_latest(feat_df: pd.DataFrame, clf, scaler) -> dict:
    """Roda o modelo na linha mais recente pra dar a previsão 'de agora'."""
    latest = feat_df.iloc[[-1]]
    X = scaler.transform(latest[FEATURE_COLUMNS])
    proba_up = clf.predict_proba(X)[0, 1]
    return {
        "date": str(latest.index[-1].date()),
        "prob_up": float(proba_up),
        "signal": "UP" if proba_up >= 0.5 else "DOWN",
        "confidence": float(max(proba_up, 1 - proba_up)),
    }


if __name__ == "__main__":
    from data import load_price_data
    from features import build_features

    df = build_features(load_price_data())
    result = train_model(df)
    print("Métricas (fora da amostra):")
    for k, v in result["metrics"].items():
        print(f"  {k}: {v}")
    print("\nImportância das features:")
    for k, v in result["importances"].items():
        print(f"  {k}: {v:.4f}")
    print("\nPrevisão mais recente:")
    print(predict_latest(df, result["clf"], result["scaler"]))
