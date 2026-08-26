# Quant Lab — histórico do projeto

Registro de tudo que foi feito nessa sessão, pra não perder o contexto.
Ponto de partida: um prompt do Claude (navegador) descrevendo um vídeo do
Instagram sobre montar um modelo de ML pra prever se uma ação sobe ou desce
na semana seguinte. A ideia era recriar isso, focado inicialmente na NVIDIA.

## O que existe hoje

```
nvidia/
├── stockml/              # pipeline Python (ML)
│   ├── config.py         # ticker, janelas, paths
│   ├── data.py           # busca preço (Yahoo Finance / Alpha Vantage / sintético)
│   ├── features.py       # indicadores técnicos + target binário
│   ├── model.py          # treina RandomForest ou LogisticRegression
│   ├── backtest.py       # simula estratégia vs comprar-e-segurar
│   ├── main.py           # roda tudo, exporta outputs/results.json
│   ├── requirements.txt  # deps pra instalar (venv local ou CI)
│   └── .venv/            # venv local (não vai pro git)
├── frontend/              # dashboard React (Vite)
│   ├── src/SignalDashboard.jsx   # componente principal (tudo nele)
│   ├── src/App.jsx
│   └── public/data/       # JSONs gerados por ticker + manifest.json
├── update_signal.sh       # roda o pipeline de 1 ticker e publica pro front
├── .github/workflows/update-signals.yml   # automação diária (GitHub Actions)
└── README.md              # instruções de uso
```

## Como rodar (resumo rápido)

```bash
# gerar/atualizar o sinal de um ativo
./update_signal.sh NVDA
./update_signal.sh PETR4.SA          # tickers B3 usam sufixo .SA
./update_signal.sh AAPL --model logistic

# subir o dashboard
cd frontend && npm run dev           # http://localhost:5173
```

O dropdown no topo do site só mostra ativos que já foram gerados pelo menos
uma vez com `update_signal.sh` (a lista vive em `frontend/public/data/manifest.json`).

## Decisões e por que

### 1. Fonte de dados: Alpha Vantage → Yahoo Finance
A Alpha Vantage mudou o free tier: `TIME_SERIES_DAILY_ADJUSTED` e
`outputsize=full` viraram endpoints pagos. O free tier real hoje só dá
~100 dias de histórico (`TIME_SERIES_DAILY` + `outputsize=compact`), o que é
pouco dado pra treinar (sobrava só ~46 amostras). Trocamos a fonte primária
pro **endpoint público de chart do Yahoo Finance**
(`query1.finance.yahoo.com/v8/finance/chart/{ticker}`) — sem API key, sem
cota, ~5 anos de histórico diário. Precisa de um header `User-Agent` de
navegador, senão o Yahoo devolve 429. Alpha Vantage ficou só como fallback
opcional; dados sintéticos (random walk) são o último recurso se nada
responder.

### 2. O que é ML aqui, de fato
- **Tipo de problema**: classificação binária supervisionada — "o retorno
  acumulado dos próximos N pregões (default 5) vai ser positivo?" (não prevê
  preço exato).
- **Modelo**: RandomForestClassifier (300 árvores) ou LogisticRegression,
  treinado com **split cronológico** (não embaralha treino/teste, pra não
  vazar dado do futuro — "look-ahead bias").
- **Features**: só indicadores técnicos derivados de preço/volume — médias
  móveis, RSI, momentum, volatilidade realizada, variação de volume, range
  intradiário. O modelo não sabe nada sobre a empresa em si (notícia,
  earnings) — só padrões numéricos.
- **Saída**: probabilidade de alta (`prob_up`), vira sinal UP/DOWN no corte
  de 0.5, "confiança" é a distância até 0.5.
- **Ressalva importante**: com pouco histórico (ex: 100 dias da Alpha
  Vantage) o modelo é basicamente ruído — métricas boas demais geralmente
  são vazamento de dado, não sinal de verdade. Com o Yahoo Finance (~5 anos,
  ~1200 amostras) fica mais robusto, mas ainda é um projeto educacional, não
  uma estratégia validada.

### 3. Preço em dólar vs BDR (a dúvida do "NVDA a US$209 mas vi R$20")
O dashboard mostra o ativo original (ex: NVDA na Nasdaq, em USD). Quando você
pesquisa em uma corretora brasileira, muitas vezes cai no **BDR** (recibo
negociado na B3 em reais), que não é 1:1 com a ação original. A Nvidia
especificamente: BDR **NVDC34**, proporção **1 ação NVDA = 48 BDRs**. O
dashboard agora mostra uma nota fixa embaixo da cotação explicando isso
(componente `CurrencyNote` em `SignalDashboard.jsx`), diferente pra ativos em
USD (aviso sobre BDR) e ativos em BRL nativo (B3 direto, sem conversão).

### 4. Multi-ativo (dropdown)
Inicialmente era só NVDA fixo no código. Evoluiu pra:
- `main.py` aceita `--ticker` qualquer.
- `update_signal.sh TICKER` salva em `frontend/public/data/{TICKER}.json` e
  atualiza `manifest.json` (lista de ativos disponíveis, sem apagar os
  antigos).
- Front busca o manifest, popula um `<select>` na navbar, lembra a última
  escolha no `localStorage`.
- Ativos já gerados nessa sessão: **NVDA, AAPL, MSFT, TSLA, PETR4.SA
  (Petrobras), BHIA3.SA (Casas Bahia)**.
- Bug real encontrado: Casas Bahia teve queda tão forte que gerou `inf` em
  algum indicador (divisão por valor perto de zero) e quebrou o treino.
  Corrigido em `features.py` (substitui `inf`/`-inf` por `NaN` antes do
  `dropna`) — deixa o pipeline robusto pra qualquer ativo com volatilidade
  extrema.

### 5. Design — três iterações
1. **V1**: visual "terminal quant" — fundo preto, ticker de texto rolando,
   tudo monoespaçado, verde neon com glow. Funcional, mas "cara de IA
   genérica" (clichê de SaaS/crypto site).
2. **V2**: tipografia mista (Fraunces serifada pro nome/título + Inter pro
   corpo + IBM Plex Mono só pros números), verde mais sóbrio, removido o
   ticker rolando, header com cotação real + sparkline.
3. **V3 (atual)**: virou "plataforma" de verdade, inspirado em
   investing.com — navbar fixa 100% largura, breadcrumb, header de
   instrumento (nome, preço, variação, abertura/máxima/mínima/volume do
   dia), layout de duas colunas (conteúdo principal + sidebar de dados tipo
   tabela), `max-width: 1360px` centralizado (full width em qualquer tela
   normal, sem esticar absurdo em monitor ultrawide). Cortados os clichês de
   IA: bordas 100% arredondadas (pill buttons) viraram cantos discretos
   (5-8px), glow no status dot removido, gradiente decorativo no header
   removido, nav links viraram texto com sublinhado em vez de pills.

### 6. Deploy planejado: Vercel + GitHub Actions
- **Python não roda em produção** — é só um script batch que gera JSON
  estático. O que fica no ar 24/7 é só o `frontend/` (React estático), que a
  Vercel hospeda de graça.
- Pra manter os dados frescos sem manter servidor Python rodando, montamos
  `.github/workflows/update-signals.yml`: roda todo dia útil (~21:30 UTC,
  depois do fechamento de Nasdaq e B3), executa o pipeline pros 6 ativos,
  commita o JSON novo se mudou. Isso dispara redeploy automático na Vercel
  (que fica de olho no repo GitHub).
- Repositório git já foi inicializado localmente (`git init`, branch `main`,
  commit inicial feito). **Faltam as partes que só dá pra fazer logado**:
  criar o repo no GitHub e importar o projeto na Vercel.

## Pendências / próximos passos

- [ ] Criar repositório no GitHub (github.com → New repository)
- [ ] `git remote add origin <url>` + `git push -u origin main`
- [ ] Importar o repo na Vercel, **Root Directory = `frontend`** (importante,
      senão ele tenta buildar a raiz inteira incluindo o Python)
- [ ] Testar o workflow manualmente (aba Actions → "Atualizar sinais" → Run
      workflow) antes de esperar o cron
- [ ] (Opcional) adicionar mais tickers na lista do workflow
      (`.github/workflows/update-signals.yml`)
- [ ] Gravar o vídeo/reel mostrando o app (dropdown → sinal → backtest)

## Comandos úteis (cheat sheet)

```bash
# gerar sinal de um ativo novo
./update_signal.sh <TICKER>

# rodar o front localmente
cd frontend && npm run dev

# build de produção (teste antes de deployar)
cd frontend && npm run build

# ver o que o pipeline gerou pra um ativo
cat frontend/public/data/NVDA.json | python3 -m json.tool | less

# gravar demo da tela (Linux/X11, ffmpeg já instalado)
ffmpeg -f x11grab -framerate 30 -video_size 1366x768 -i :0.0 \
  -f pulse -i default -c:v libx264 -preset ultrafast -crf 18 \
  -pix_fmt yuv420p -c:a aac -b:a 128k -t 30 ~/Videos/quantlab-demo.mp4
```

## Avisos permanentes do projeto

- **Não é recomendação de investimento** — projeto educacional de ML
  aplicado a finanças.
- Acurácia de "sobe ou desce" pra ações costuma ficar perto de 50-55% mesmo
  com modelo bom — mercado é ruidoso. Desconfiar de resultado bom demais.
- Backtest é ingênuo (sem custo de corretagem, slippage ou imposto).
- Free tier da Alpha Vantage é bem limitado — por isso ela é só fallback,
  não fonte principal.
