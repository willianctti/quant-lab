"""
backtest.py
Simula uma estratégia simples: toda vez que o modelo prevê UP com confiança
>= PROB_THRESHOLD, "compra" e segura pelo horizonte de HORIZON_DAYS; caso
contrário fica fora do mercado. Compara com buy & hold.

É um backtest ingênuo (sem custos de transação, slippage, etc) — serve pra
validar a lógica do pipeline, não é uma estratégia pronta pra operar.
"""

import warnings
import matplotlib
matplotlib.use("Agg")  # backend sem tela, só pra salvar PNG
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

import config

warnings.filterwarnings("ignore")


def run_backtest(test_df: pd.DataFrame) -> dict:
    df = test_df.copy()

    # sinal binário: só entra comprado se a confiança do modelo for alta o suficiente
    df["position"] = (df["pred_proba"] >= config.PROB_THRESHOLD).astype(int)

    # retorno da estratégia no período = retorno futuro realizado * se entrou ou não
    df["strategy_return"] = df["position"] * df["future_return"]

    equity_strategy = config.INITIAL_CAPITAL * (1 + df["strategy_return"]).cumprod()
    equity_bh = config.INITIAL_CAPITAL * (1 + df["future_return"]).cumprod()

    total_return_strategy = equity_strategy.iloc[-1] / config.INITIAL_CAPITAL - 1
    total_return_bh = equity_bh.iloc[-1] / config.INITIAL_CAPITAL - 1

    trades = df[df["position"] == 1]
    win_rate = (trades["future_return"] > 0).mean() if len(trades) else float("nan")

    periods_per_year = 252 / config.HORIZON_DAYS
    strat_mean = df["strategy_return"].mean()
    strat_std = df["strategy_return"].std()
    sharpe = (
        (strat_mean / strat_std) * np.sqrt(periods_per_year)
        if strat_std and strat_std > 0
        else float("nan")
    )

    metrics = {
        "total_return_strategy": float(total_return_strategy),
        "total_return_buy_hold": float(total_return_bh),
        "n_trades": int(df["position"].sum()),
        "win_rate": float(win_rate) if win_rate == win_rate else None,
        "sharpe_approx": float(sharpe) if sharpe == sharpe else None,
        "final_equity_strategy": float(equity_strategy.iloc[-1]),
        "final_equity_buy_hold": float(equity_bh.iloc[-1]),
    }

    # gráfico
    plt.figure(figsize=(10, 5))
    plt.plot(equity_strategy.index, equity_strategy.values, label="Estratégia (modelo)")
    plt.plot(equity_bh.index, equity_bh.values, label="Buy & Hold", linestyle="--")
    plt.title(f"Backtest — {config.TICKER} (fora da amostra)")
    plt.xlabel("Data")
    plt.ylabel("Capital (US$)")
    plt.legend()
    plt.tight_layout()
    plt.savefig(config.EQUITY_CURVE_PNG, dpi=120)
    plt.close()

    return {
        "metrics": metrics,
        "equity_strategy": equity_strategy,
        "equity_buy_hold": equity_bh,
    }


if __name__ == "__main__":
    from data import load_price_data
    from features import build_features
    from model import train_model

    df = build_features(load_price_data())
    result = train_model(df)
    bt = run_backtest(result["test_df"])
    print("Métricas do backtest:")
    for k, v in bt["metrics"].items():
        print(f"  {k}: {v}")
    print(f"\nGráfico salvo em {config.EQUITY_CURVE_PNG}")
