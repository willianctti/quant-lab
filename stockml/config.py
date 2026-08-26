"""
config.py
Configurações centrais do pipeline. Mude o TICKER aqui pra testar outra ação.
"""

import os

# --- Ativo alvo ---
TICKER = "NVDA"

# --- API de dados ---
# Fonte primária é o Yahoo Finance (grátis, sem key, ~5 anos de histórico).
# Alpha Vantage é só fallback opcional caso o Yahoo esteja fora do ar —
# pega uma key grátis em https://www.alphavantage.co/support/#api-key
# (free tier bem limitado: só 100 dias de histórico).
ALPHA_VANTAGE_API_KEY = os.environ.get("ALPHA_VANTAGE_API_KEY", "")
ALPHA_VANTAGE_BASE_URL = "https://www.alphavantage.co/query"

# --- Janela de previsão ---
# "next week's return" = retorno olhando N pregões pra frente (5 = ~1 semana útil)
HORIZON_DAYS = 5

# --- Features (janelas de médias móveis / indicadores) ---
MA_WINDOWS = [5, 10, 20, 50]
RSI_WINDOW = 14
VOL_WINDOW = 10

# --- Split treino/teste (sempre respeitando a ordem temporal, sem embaralhar) ---
TEST_SIZE = 0.2

# --- Modelo ---
RANDOM_STATE = 42
MODEL_PATH = "outputs/model.joblib"

# --- Backtest ---
INITIAL_CAPITAL = 10_000.0
PROB_THRESHOLD = 0.55  # só entra comprado se o modelo tiver essa confiança pra cima

# --- Caches / saídas ---
CACHE_DIR = "data_cache"
OUTPUTS_DIR = "outputs"
RESULTS_JSON = "outputs/results.json"
EQUITY_CURVE_PNG = "outputs/equity_curve.png"
