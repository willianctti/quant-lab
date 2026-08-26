# Stock ML Signal Pipeline

Pipeline pra prever se o retorno de uma ação nos próximos N pregões (default 5,
ou seja "próxima semana") vai ser positivo ou negativo. Classificação binária,
não valor exato de preço.

## Estrutura

- `config.py`     — todas as configurações (ticker, API key, janelas, etc)
- `data.py`       — busca dados na Alpha Vantage (cai pra dados sintéticos se não tiver key/internet)
- `features.py`   — indicadores técnicos (médias móveis, RSI, momentum, volatilidade...) + target binário
- `model.py`      — treina RandomForest ou LogisticRegression, split respeitando ordem temporal
- `backtest.py`   — simula a estratégia vs buy & hold, salva outputs/equity_curve.png
- `main.py`       — roda o pipeline inteiro e exporta outputs/results.json

## Como rodar

1. Instala as libs (provavelmente já tem a maioria):
   ```
   pip3 install pandas numpy scikit-learn matplotlib requests joblib
   ```

2. Pega uma API key grátis: https://www.alphavantage.co/support/#api-key

3. Exporta a key e roda:
   ```
   export ALPHA_VANTAGE_API_KEY="sua_key_aqui"
   python3 main.py --ticker NVDA
   ```

   Sem a key, o pipeline roda igual mas usando dados SINTÉTICOS (random walk),
   só pra validar que a lógica funciona ponta a ponta.

4. Isso gera:
   - `outputs/results.json` — consumido pelo dashboard React
   - `outputs/equity_curve.png` — gráfico do backtest
   - `outputs/model.joblib` — modelo treinado salvo
   - `data_cache/<TICKER>.csv` — cache dos dados (apaga se quiser forçar refetch)

5. Cole o conteúdo de `outputs/results.json` no dashboard React (`signal_dashboard.jsx`,
   na constante `RESULTS`) pra ver com dados reais.

## Avisos importantes

- **Isso não é recomendação de investimento.** É um projeto educacional de ML aplicado a finanças.
- A acurácia de "vai subir ou não" pra ações costuma ficar perto de 50-55% mesmo
  com modelos sofisticados — mercado é barulhento. Desconfie de qualquer resultado
  "bom demais" (provavelmente é vazamento de dado do futuro, o famoso "look-ahead bias").
- O backtest é ingênuo: sem custos de corretagem, sem slippage, sem imposto.
  Não usa isso pra operar de verdade sem validar muito mais.
- Free tier da Alpha Vantage é limitado (~25 chamadas/dia) — por isso o cache em CSV.
