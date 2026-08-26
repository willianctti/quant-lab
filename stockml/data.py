"""
data.py
Busca dados históricos diários.

Fonte primária: Yahoo Finance (endpoint público de chart, sem API key, sem
rate limit agressivo, ~5 anos de histórico diário). Alpha Vantage fica como
fallback opcional (free tier bem limitado: só 100 dias, sem key nenhuma ela
nem entra em jogo).

Se nenhuma fonte real responder (sem internet, endpoint fora do ar), cai num
gerador de dados sintéticos só pra você conseguir testar o pipeline inteiro
de ponta a ponta antes de plugar dados reais.
"""

import os
import warnings
import numpy as np
import pandas as pd
import requests

import config

warnings.filterwarnings("ignore")


def _cache_path(ticker: str) -> str:
    os.makedirs(config.CACHE_DIR, exist_ok=True)
    return os.path.join(config.CACHE_DIR, f"{ticker}.csv")


YAHOO_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
}


def fetch_yahoo(ticker: str, range_: str = "5y") -> pd.DataFrame:
    """Busca série diária no endpoint público de chart do Yahoo Finance.

    Sem API key, sem cota diária. Precisa de um User-Agent de navegador,
    senão o Yahoo derruba a requisição com 429.
    """
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
    params = {"range": range_, "interval": "1d"}
    resp = requests.get(url, params=params, headers=YAHOO_HEADERS, timeout=30)
    resp.raise_for_status()
    payload = resp.json()

    result = payload.get("chart", {}).get("result")
    if not result:
        raise RuntimeError(f"Resposta inesperada do Yahoo Finance: {payload}")

    result = result[0]
    timestamps = result["timestamp"]
    quote = result["indicators"]["quote"][0]
    adjclose = result["indicators"].get("adjclose", [{}])[0].get("adjclose", quote["close"])

    df = pd.DataFrame(
        {
            "open": quote["open"],
            "high": quote["high"],
            "low": quote["low"],
            "close": quote["close"],
            "adj_close": adjclose,
            "volume": quote["volume"],
        },
        index=pd.to_datetime(timestamps, unit="s").normalize(),
    )
    df.index.name = "date"
    df = df.dropna(subset=["open", "high", "low", "close"])
    df = df.astype(float)
    return df


def fetch_meta(ticker: str) -> dict:
    """Busca metadados leves (nome da empresa, moeda, bolsa) via Yahoo Finance.

    Chamada separada do cache de preço — sempre roda fresca (é barata: range
    curto) pra garantir que o front sempre tem nome/moeda corretos mesmo
    quando o preço vem do CSV em cache.
    """
    try:
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
        resp = requests.get(url, params={"range": "5d", "interval": "1d"}, headers=YAHOO_HEADERS, timeout=15)
        resp.raise_for_status()
        meta = resp.json()["chart"]["result"][0]["meta"]
        return {
            "company_name": meta.get("longName") or meta.get("shortName") or ticker,
            "currency": meta.get("currency", "USD"),
            "exchange": meta.get("fullExchangeName", ""),
        }
    except Exception:
        return {"company_name": ticker, "currency": "USD", "exchange": ""}


def fetch_alpha_vantage(ticker: str) -> pd.DataFrame:
    """Busca série diária na Alpha Vantage (TIME_SERIES_DAILY, endpoint free tier).

    TIME_SERIES_DAILY_ADJUSTED virou endpoint premium — o free tier só libera
    esse (sem ajuste de dividendos/splits). Pra NVDA (sem histórico de dividendos
    e sem splits recentes no período usado aqui) isso não faz diferença prática.
    """
    if not config.ALPHA_VANTAGE_API_KEY:
        raise RuntimeError(
            "Sem ALPHA_VANTAGE_API_KEY configurada. "
            "Exporte a variável de ambiente ou edite config.py."
        )

    params = {
        "function": "TIME_SERIES_DAILY",
        "symbol": ticker,
        "outputsize": "compact",  # "full" virou premium; compact = últimos ~100 pregões (free tier)
        "apikey": config.ALPHA_VANTAGE_API_KEY,
    }
    resp = requests.get(config.ALPHA_VANTAGE_BASE_URL, params=params, timeout=30)
    resp.raise_for_status()
    payload = resp.json()

    key = "Time Series (Daily)"
    if key not in payload:
        raise RuntimeError(f"Resposta inesperada da API: {payload}")

    df = pd.DataFrame(payload[key]).T
    df.index = pd.to_datetime(df.index)
    df = df.sort_index()
    df = df.rename(
        columns={
            "1. open": "open",
            "2. high": "high",
            "3. low": "low",
            "4. close": "close",
            "5. volume": "volume",
        }
    )
    df = df[["open", "high", "low", "close", "volume"]].astype(float)
    df["adj_close"] = df["close"]
    return df


def generate_synthetic(ticker: str, n_days: int = 1500, seed: int = 7) -> pd.DataFrame:
    """
    Gera uma série de preços sintética (random walk com drift + volatilidade
    em clusters) só pra testar o pipeline sem depender de internet/API key.
    NÃO é dado real — troque por fetch_alpha_vantage assim que tiver a key.
    """
    rng = np.random.default_rng(seed)
    dates = pd.bdate_range(end=pd.Timestamp.today(), periods=n_days)

    # volatilidade em regimes (pra ficar mais realista que ruído puro)
    regime_len = 60
    n_regimes = n_days // regime_len + 1
    vol_regimes = rng.uniform(0.010, 0.035, n_regimes)
    daily_vol = np.repeat(vol_regimes, regime_len)[:n_days]

    drift = 0.0004
    shocks = rng.normal(drift, 1.0, n_days) * daily_vol
    log_returns = shocks
    price = 100 * np.exp(np.cumsum(log_returns))

    close = price
    open_ = close * (1 + rng.normal(0, 0.003, n_days))
    high = np.maximum(open_, close) * (1 + np.abs(rng.normal(0, 0.004, n_days)))
    low = np.minimum(open_, close) * (1 - np.abs(rng.normal(0, 0.004, n_days)))
    volume = rng.integers(5_000_000, 60_000_000, n_days).astype(float)

    df = pd.DataFrame(
        {
            "open": open_,
            "high": high,
            "low": low,
            "close": close,
            "adj_close": close,
            "volume": volume,
        },
        index=dates,
    )
    df.index.name = "date"
    return df


def load_price_data(ticker: str = None, use_cache: bool = True) -> pd.DataFrame:
    ticker = ticker or config.TICKER
    path = _cache_path(ticker)

    if use_cache and os.path.exists(path):
        df = pd.read_csv(path, index_col=0, parse_dates=True)
        return df

    df, source = None, None
    try:
        df = fetch_yahoo(ticker)
        source = "yahoo_finance"
    except Exception as e_yahoo:
        print(f"[data.py] Yahoo Finance falhou ({e_yahoo}). Tentando Alpha Vantage...")
        try:
            df = fetch_alpha_vantage(ticker)
            source = "alpha_vantage"
        except Exception as e_av:
            print(f"[data.py] Alpha Vantage também falhou ({e_av}). Usando dados sintéticos pra demo.")
            df = generate_synthetic(ticker)
            source = "synthetic"

    df.to_csv(path)
    df.attrs["source"] = source
    return df


if __name__ == "__main__":
    df = load_price_data()
    print(df.tail())
    print(f"\n{len(df)} linhas carregadas para {config.TICKER}")
