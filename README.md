# Quant Lab — sinal binário multi-ativo (próximos N pregões)

Projeto com duas partes:

- `stockml/` — pipeline Python (config → data → features → model → backtest) que
  treina um classificador binário ("sobe ou desce nos próximos N pregões") pra
  qualquer ticker e exporta `outputs/results.json`.
- `frontend/` — dashboard React (Vite) com navbar, dropdown de ativo, gráfico de
  preço, backtest, métricas do modelo e feature importance. Lê os arquivos em
  `frontend/public/data/`.

## Setup (primeira vez)

```bash
# backend
cd stockml
python3 -m venv .venv
source .venv/bin/activate
pip install pandas numpy scikit-learn matplotlib requests joblib

# frontend
cd ../frontend
npm install
```

## Rodar o dia a dia

1. Da raiz do projeto, gera/atualiza o sinal de um ativo:
   ```bash
   ./update_signal.sh NVDA
   ```
   Isso roda o pipeline inteiro e salva em `frontend/public/data/NVDA.json`,
   além de atualizar `frontend/public/data/manifest.json` (a lista que
   alimenta o dropdown do dashboard).

2. Sobe o dashboard:
   ```bash
   cd frontend
   npm run dev
   ```
   Abre http://localhost:5173 — o dropdown no topo troca de ativo (só entre
   os que já foram gerados pelo passo 1), e o botão "↻ atualizar" recarrega
   os dados mais recentes do ativo selecionado.

## Como o pipeline de ML gera o sinal

`stockml/` é linear — cada arquivo faz uma etapa e passa o resultado pro
próximo, amarrado por `main.py`. Cada rodada treina um modelo do zero, só com
o histórico daquele ticker (sem estado compartilhado entre ativos):

1. **`config.py`** — parâmetros centrais: ticker, horizonte de previsão
   (`HORIZON_DAYS`, default 5 pregões), janelas dos indicadores, split
   treino/teste, limiar de confiança do backtest, caminhos de cache/output.

2. **`data.py`** — busca o histórico diário (OHLCV) de um ticker. Tenta nesta
   ordem: **Yahoo Finance** (endpoint público, sem API key, fonte primária) →
   **Alpha Vantage** (fallback, só se `ALPHA_VANTAGE_API_KEY` estiver
   configurada — free tier bem limitado) → **dados sintéticos** (random walk
   com drift + regimes de volatilidade, último recurso pra não travar o
   pipeline). Resultado cacheado em `stockml/data_cache/<TICKER>.csv`; apaga
   o CSV pra forçar um refetch.

3. **`features.py`** — transforma preço bruto em variáveis pro modelo:
   retorno diário, distância até médias móveis (5/10/20/50 dias), momentum em
   várias janelas, volatilidade realizada, RSI, variação de volume e range
   intradiário. Monta também o **alvo**: 1 se o retorno acumulado dos
   próximos `HORIZON_DAYS` pregões for positivo, 0 caso contrário — o modelo
   prevê **direção**, não preço.

4. **`model.py`** — separa treino/teste respeitando a **ordem cronológica**
   (sem embaralhar, pra não vazar informação do futuro pro treino). Escala as
   features e treina um `RandomForestClassifier` (300 árvores) ou, com
   `--model logistic`, uma `LogisticRegression`. Calcula métricas fora da
   amostra (acurácia, precisão, recall, ROC AUC) e a previsão do dia mais
   recente.

5. **`backtest.py`** — simula comprar quando a probabilidade prevista de alta
   é `>= PROB_THRESHOLD` (55% por padrão) e ficar fora quando não é. Compara
   com comprar-e-segurar (buy & hold): retorno total, win rate, Sharpe
   aproximado. Ingênuo — sem custo de corretagem, slippage ou imposto.

6. **`main.py`** — roda `data → features → model → backtest` e exporta tudo
   num `outputs/results.json` (previsão, métricas, importância das features,
   curva do backtest, preços recentes, metadados do ativo), além de
   `outputs/equity_curve.png` e `outputs/model.joblib`.

### Do JSON gerado ao dashboard

O React nunca chama Python — só lê arquivos estáticos. Quem faz a ponte é o
`update_signal.sh`:

```
./update_signal.sh NVDA
  └─ python3 stockml/main.py --ticker NVDA  →  stockml/outputs/results.json
  └─ copia pra frontend/public/data/NVDA.json
  └─ atualiza frontend/public/data/manifest.json (alimenta o dropdown)
```

Cada ativo vira um JSON independente; o dashboard troca de ativo trocando qual
JSON busca — sem backend rodando. Em produção (Vercel), o GitHub Actions
(`.github/workflows/update-signals.yml`) mantém os JSONs frescos: roda em
dias úteis após o fechamento de Nasdaq/B3, executa `update_signal.sh` pra
cada ativo e commita o que mudou, disparando redeploy automático do front.

## Adicionar mais ativos

Qualquer ticker que o Yahoo Finance reconheça funciona. Tickers dos EUA usam
o símbolo puro; tickers da B3 (bolsa brasileira) usam o sufixo `.SA`:

```bash
./update_signal.sh AAPL
./update_signal.sh MSFT --model logistic
./update_signal.sh PETR4.SA     # Petrobras
./update_signal.sh BHIA3.SA     # Casas Bahia
```

Cada rodada só adiciona/atualiza uma entrada no dropdown — não apaga os
outros ativos já gerados.

## Sobre preços em BRL vs USD / BDRs

Ativos dos EUA (NVDA, AAPL...) aparecem em dólar, cotação original da bolsa
americana. Se você pesquisar o mesmo ativo numa corretora brasileira e ver um
preço bem diferente, provavelmente é o **BDR** (recibo negociado na B3 em
reais) — proporção geralmente diferente de 1:1 com a ação original (ex:
NVDC34, o BDR da Nvidia, é 1 ação = 48 BDRs). O dashboard mostra essa
observação embaixo da cotação de cada ativo.

## Avisos

- **Não é recomendação de investimento.** Projeto educacional de ML aplicado
  a finanças.
- Acurácia de "sobe ou desce" pra ações costuma ficar perto de 50-55% mesmo
  com modelo bom — mercado é barulhento. Desconfie de resultado bom demais
  (provável look-ahead bias).
- Backtest é ingênuo: sem custo de corretagem, sem slippage, sem imposto.
- Free tier da Alpha Vantage é limitado (~25 chamadas/dia) — por isso ela é
  só fallback, e por isso o cache em `stockml/data_cache/`.
