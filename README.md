# Quant Lab — sinal binário multi-ativo (próximos N pregões)

Projeto com duas partes:

- `stockml/` — pipeline Python (config → data → features → model → backtest) que
  treina um classificador binário ("sobe ou desce nos próximos N pregões") pra
  qualquer ticker e exporta `outputs/results.json`.
- `frontend/` — dashboard React (Vite) com navbar, dropdown de ativo, gráfico de
  preço, backtest, métricas do modelo e feature importance. Lê os arquivos em
  `frontend/public/data/`.

## Setup (primeira vez)

Já rodei tudo isso agora, mas pra referência futura / outra máquina:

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

A fonte de dados padrão é o **Yahoo Finance** (endpoint público, sem API key,
~5 anos de histórico diário, sem cota). Não precisa configurar nada — se o
Yahoo cair, o pipeline tenta Alpha Vantage (se `ALPHA_VANTAGE_API_KEY`
estiver setada) e, em último caso, cai pra dados sintéticos.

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
reais) — que costuma ter uma proporção diferente de 1:1 com a ação original
(ex: NVDC34, o BDR da Nvidia, é 1 ação = 48 BDRs). O dashboard mostra essa
observação automaticamente embaixo da cotação de cada ativo.

## Avisos

- **Não é recomendação de investimento.** Projeto educacional de ML aplicado
  a finanças, no estilo do vídeo que você viu.
- Acurácia de "sobe ou desce" pra ações costuma ficar perto de 50-55% mesmo
  com modelo bom — mercado é barulhento. Desconfie de resultado bom demais
  (provável look-ahead bias).
- Backtest é ingênuo: sem custo de corretagem, sem slippage, sem imposto.
- Free tier da Alpha Vantage é limitado (~25 chamadas/dia) — por isso o cache
  em `stockml/data_cache/`. Apaga o CSV lá se quiser forçar um refetch.
