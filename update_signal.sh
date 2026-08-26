#!/usr/bin/env bash
# Roda o pipeline de ML pra um ticker e publica o resultado pro front React ler.
# Uso: ./update_signal.sh [TICKER] [--model logistic|random_forest]
#
# Tickers dos EUA: NVDA, AAPL, MSFT, TSLA...
# Tickers da B3 (Brasil): sufixo .SA -> PETR4.SA, VALE3.SA, BHIA3.SA (Casas Bahia)...
set -e

TICKER="${1:-NVDA}"
shift || true

cd "$(dirname "$0")/stockml"
# usa a venv local se existir (seu PC); em CI (GitHub Actions) as libs já
# estão instaladas direto no runner via requirements.txt, sem venv.
[ -f .venv/bin/activate ] && source .venv/bin/activate

echo "Rodando pipeline para $TICKER..."
python3 main.py --ticker "$TICKER" "$@"

TICKER_UPPER=$(echo "$TICKER" | tr '[:lower:]' '[:upper:]')
DATA_DIR="../frontend/public/data"
mkdir -p "$DATA_DIR"
cp outputs/results.json "$DATA_DIR/$TICKER_UPPER.json"

python3 - "$TICKER_UPPER" "$DATA_DIR" <<'PYEOF'
import json, sys, os

ticker_upper, data_dir = sys.argv[1], sys.argv[2]
manifest_path = os.path.join(data_dir, "manifest.json")

with open(os.path.join(data_dir, f"{ticker_upper}.json")) as f:
    r = json.load(f)

entry = {
    "ticker": r["ticker"],
    "company_name": r.get("company_name", r["ticker"]),
    "currency": r.get("currency", "USD"),
    "exchange": r.get("exchange", ""),
    "updated": r["latest_prediction"]["date"],
}

manifest = []
if os.path.exists(manifest_path):
    with open(manifest_path) as f:
        manifest = json.load(f)

manifest = [m for m in manifest if m["ticker"] != entry["ticker"]]
manifest.append(entry)
manifest.sort(key=lambda m: m["ticker"])

with open(manifest_path, "w") as f:
    json.dump(manifest, f, indent=2)

print(f"manifest.json atualizado ({len(manifest)} ativos disponíveis)")
PYEOF

echo "$TICKER_UPPER pronto em frontend/public/data/$TICKER_UPPER.json"
