"""
main.py
Roda o pipeline inteiro: data -> features -> model -> backtest
e exporta outputs/results.json (consumido pelo front React) +
outputs/equity_curve.png.

Uso:
    python3 main.py
    python3 main.py --ticker AAPL --model logistic
"""

import argparse
import json
import os

import config
from data import load_price_data, fetch_meta
from features import build_features
from model import train_model, predict_latest
from backtest import run_backtest


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ticker", default=config.TICKER)
    parser.add_argument("--model", default="random_forest", choices=["random_forest", "logistic"])
    args = parser.parse_args()

    config.TICKER = args.ticker

    os.makedirs(config.OUTPUTS_DIR, exist_ok=True)

    print(f"[1/4] Carregando dados de {args.ticker}...")
    raw = load_price_data(args.ticker)
    source = raw.attrs.get("source", "cache")
    meta = fetch_meta(args.ticker)

    print("[2/4] Calculando features...")
    feat = build_features(raw)

    print(f"[3/4] Treinando modelo ({args.model})...")
    result = train_model(feat, model_type=args.model)
    latest_pred = predict_latest(feat, result["clf"], result["scaler"])

    print("[4/4] Rodando backtest...")
    bt = run_backtest(result["test_df"])

    # série pro gráfico do front (equity curve)
    equity_series = [
        {
            "date": str(d.date()),
            "strategy": float(s),
            "buy_hold": float(b),
        }
        for d, s, b in zip(
            bt["equity_strategy"].index,
            bt["equity_strategy"].values,
            bt["equity_buy_hold"].values,
        )
    ]

    # preço recente de verdade (não é feature do modelo, só pro header do front
    # mostrar cotação atual + sparkline)
    recent = raw.tail(90)
    recent_prices = [
        {"date": str(d.date()), "close": float(c)}
        for d, c in zip(recent.index, recent["adj_close"].values)
    ]
    last_close = float(recent["adj_close"].iloc[-1])
    prev_close = float(recent["adj_close"].iloc[-2])
    last_row = raw.iloc[-1]
    today_stats = {
        "open": float(last_row["open"]),
        "high": float(last_row["high"]),
        "low": float(last_row["low"]),
        "volume": float(last_row["volume"]),
    }

    payload = {
        "ticker": args.ticker,
        "company_name": meta["company_name"],
        "currency": meta["currency"],
        "exchange": meta["exchange"],
        "data_source": source,
        "horizon_days": config.HORIZON_DAYS,
        "model_type": args.model,
        "latest_prediction": latest_pred,
        "model_metrics": result["metrics"],
        "feature_importances": result["importances"],
        "backtest_metrics": bt["metrics"],
        "equity_curve": equity_series,
        "recent_prices": recent_prices,
        "last_close": last_close,
        "prev_close": prev_close,
        "daily_change_pct": (last_close - prev_close) / prev_close,
        "today": today_stats,
    }

    with open(config.RESULTS_JSON, "w") as f:
        json.dump(payload, f, indent=2)

    print(f"\n✅ Pronto! Resultados em {config.RESULTS_JSON}")
    print(f"   Gráfico em {config.EQUITY_CURVE_PNG}")
    print(f"\nPrevisão mais recente ({latest_pred['date']}): "
          f"{latest_pred['signal']} (prob. de subir: {latest_pred['prob_up']:.1%})")


if __name__ == "__main__":
    main()
