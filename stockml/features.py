"""
features.py
Transforma preços brutos em features pro modelo + o target binário
("o retorno dos próximos N pregões vai ser positivo?").
"""

import numpy as np
import pandas as pd

import config


def _rsi(series: pd.Series, window: int) -> pd.Series:
    delta = series.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    avg_gain = gain.rolling(window).mean()
    avg_loss = loss.rolling(window).mean()
    rs = avg_gain / avg_loss.replace(0, np.nan)
    rsi = 100 - (100 / (1 + rs))
    return rsi.fillna(50)


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()

    out["return_1d"] = out["adj_close"].pct_change()
    out["log_return_1d"] = np.log(out["adj_close"] / out["adj_close"].shift(1))

    # médias móveis e distância do preço até elas (normalizada)
    for w in config.MA_WINDOWS:
        ma = out["adj_close"].rolling(w).mean()
        out[f"dist_ma_{w}"] = (out["adj_close"] - ma) / ma

    # momentum em várias janelas
    for w in [5, 10, 20]:
        out[f"momentum_{w}"] = out["adj_close"].pct_change(w)

    # volatilidade realizada
    out["volatility"] = out["return_1d"].rolling(config.VOL_WINDOW).std()

    # RSI
    out["rsi"] = _rsi(out["adj_close"], config.RSI_WINDOW)

    # variação de volume
    out["volume_change"] = out["volume"].pct_change()
    out["volume_z"] = (
        out["volume"] - out["volume"].rolling(20).mean()
    ) / out["volume"].rolling(20).std()

    # range intradiário como proxy de volatilidade
    out["high_low_range"] = (out["high"] - out["low"]) / out["close"]

    # --- target: retorno acumulado dos próximos HORIZON_DAYS pregões ---
    future_price = out["adj_close"].shift(-config.HORIZON_DAYS)
    out["future_return"] = (future_price - out["adj_close"]) / out["adj_close"]
    out["target"] = (out["future_return"] > 0).astype(int)

    # ativos com quedas/altas extremas (ex: ações quase indo a zero) podem gerar
    # divisão por valores próximos de zero e estourar pra +-inf — trata como NaN
    # e descarta, senão o scaler do modelo quebra.
    out = out.replace([np.inf, -np.inf], np.nan)
    out = out.dropna()
    return out


FEATURE_COLUMNS = [
    "return_1d",
    "log_return_1d",
    "dist_ma_5",
    "dist_ma_10",
    "dist_ma_20",
    "dist_ma_50",
    "momentum_5",
    "momentum_10",
    "momentum_20",
    "volatility",
    "rsi",
    "volume_change",
    "volume_z",
    "high_low_range",
]


if __name__ == "__main__":
    from data import load_price_data

    df = load_price_data()
    feat = build_features(df)
    print(feat[FEATURE_COLUMNS + ["target"]].tail())
    print(f"\nTaxa de positivos (subiu na semana seguinte): {feat['target'].mean():.2%}")
