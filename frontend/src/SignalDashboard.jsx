import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from "recharts";

const localeFor = (currency) => (currency === "BRL" ? "pt-BR" : "en-US");

const fmtPct = (x, digits = 1) =>
  x === null || x === undefined || Number.isNaN(x) ? "—" : `${(x * 100).toFixed(digits)}%`;
const fmtSignedPct = (x, digits = 2) => {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  const s = (x * 100).toFixed(digits);
  return x > 0 ? `+${s}%` : `${s}%`;
};
const fmtNum = (x, digits = 2) =>
  x === null || x === undefined || Number.isNaN(x) ? "—" : x.toFixed(digits);
const fmtPrice = (x, currency = "USD", digits = 2) =>
  x === null || x === undefined
    ? "—"
    : x.toLocaleString(localeFor(currency), { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits });
const fmtMoneyCompact = (x, currency = "USD") =>
  x === null || x === undefined
    ? "—"
    : x.toLocaleString(localeFor(currency), { style: "currency", currency, maximumFractionDigits: 0 });
const fmtVolume = (x) => {
  if (x === null || x === undefined) return "—";
  if (x >= 1_000_000_000) return `${(x / 1_000_000_000).toFixed(2)}B`;
  if (x >= 1_000_000) return `${(x / 1_000_000).toFixed(1)}M`;
  if (x >= 1_000) return `${(x / 1_000).toFixed(0)}K`;
  return `${x}`;
};
const fmtDateLong = (iso) => {
  if (!iso) return "—";
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
};
const fmtDateShort = (iso) => {
  if (!iso) return "—";
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
};

const LS_KEY = "qlab_ticker";

function GlobalStyle() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');

      .qlab {
        --bg: #0a0d0a;
        --bg-nav: #0b0e0b;
        --surface: #12160f;
        --surface-2: #171d16;
        --border: #212820;
        --border-soft: #181e17;
        --ink: #eef1e9;
        --ink-dim: #92a08c;
        --ink-faint: #5c6558;
        --green: #4fb87a;
        --green-soft: rgba(79, 184, 122, 0.12);
        --red: #d9695f;
        --red-soft: rgba(217, 105, 95, 0.12);
        --gold: #c9a26a;
        --r: 8px;
        --rs: 5px;
        --max: 1360px;

        background: var(--bg);
        color: var(--ink);
        font-family: 'Inter', system-ui, sans-serif;
        min-height: 100vh;
        scroll-behavior: smooth;
      }
      .qlab * { box-sizing: border-box; }
      .qlab .serif { font-family: 'Fraunces', Georgia, serif; }
      .qlab .mono { font-family: 'IBM Plex Mono', ui-monospace, monospace; }
      .qlab section { scroll-margin-top: 100px; }

      /* ---------- navbar ---------- */
      .qlab .navbar {
        position: sticky;
        top: 0;
        z-index: 20;
        background: var(--bg-nav);
        border-bottom: 1px solid var(--border-soft);
      }
      .qlab .navbar-inner {
        max-width: var(--max);
        margin: 0 auto;
        padding: 0 32px;
        height: 54px;
        display: flex;
        align-items: center;
        gap: 22px;
      }
      .qlab .brand {
        display: flex;
        align-items: center;
        gap: 8px;
        font-family: 'Fraunces', Georgia, serif;
        font-size: 16px;
        font-weight: 600;
        letter-spacing: -0.01em;
        white-space: nowrap;
      }
      .qlab .brand-mark {
        width: 20px; height: 20px;
        border-radius: 4px;
        background: var(--green);
        color: #08120c;
        display: flex; align-items: center; justify-content: center;
        font-family: 'IBM Plex Mono', monospace;
        font-size: 10px;
        font-weight: 700;
      }

      .qlab .ticker-select {
        background: var(--surface);
        border: 1px solid var(--border);
        color: var(--ink);
        font-family: 'IBM Plex Mono', monospace;
        font-size: 12px;
        padding: 6px 10px;
        border-radius: var(--rs);
        cursor: pointer;
        max-width: 220px;
      }
      .qlab .ticker-select:focus { outline: 1px solid var(--green); }

      .qlab .nav-links {
        display: flex;
        gap: 18px;
        flex: 1;
        padding-left: 6px;
      }
      .qlab .nav-links a {
        color: var(--ink-faint);
        text-decoration: none;
        font-size: 12.5px;
        font-weight: 500;
        letter-spacing: 0.02em;
        padding: 4px 1px;
        border-bottom: 1px solid transparent;
      }
      .qlab .nav-links a:hover { color: var(--ink); border-bottom-color: var(--border); }
      .qlab .nav-right {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 11.5px;
        color: var(--ink-faint);
        white-space: nowrap;
      }
      .qlab .live-dot {
        width: 5px; height: 5px; border-radius: 50%;
        background: var(--green);
        display: inline-block;
        margin-right: 6px;
      }
      .qlab .refresh-btn {
        background: transparent;
        border: 1px solid var(--border);
        color: var(--ink-faint);
        font-size: 11.5px;
        padding: 5px 11px;
        border-radius: var(--rs);
        cursor: pointer;
        font-family: 'Inter', sans-serif;
      }
      .qlab .refresh-btn:hover { color: var(--green); border-color: var(--border); }

      /* ---------- instrument header ---------- */
      .qlab .instrument {
        border-bottom: 1px solid var(--border-soft);
        background: var(--bg-nav);
      }
      .qlab .instrument-inner {
        max-width: var(--max);
        margin: 0 auto;
        padding: 20px 32px 24px 32px;
      }
      .qlab .breadcrumb {
        font-size: 11px;
        color: var(--ink-faint);
        margin-bottom: 14px;
      }
      .qlab .breadcrumb b { color: var(--ink-dim); font-weight: 500; }
      .qlab .instrument-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 28px;
        flex-wrap: wrap;
      }
      .qlab .instrument-left { flex: 1; min-width: 300px; }
      .qlab .name-row { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
      .qlab .company-name { font-size: 28px; font-weight: 600; letter-spacing: -0.01em; }
      .qlab .company-full { font-size: 13px; color: var(--ink-faint); margin-top: 1px; }
      .qlab .ticker-pill {
        font-family: 'IBM Plex Mono', monospace;
        font-size: 11px;
        color: var(--ink-dim);
        border: 1px solid var(--border);
        border-radius: 4px;
        padding: 2px 6px;
      }
      .qlab .price-row { display: flex; align-items: baseline; gap: 10px; margin-top: 10px; }
      .qlab .price-now { font-family: 'IBM Plex Mono', monospace; font-size: 25px; font-weight: 500; }
      .qlab .price-change {
        font-family: 'IBM Plex Mono', monospace;
        font-size: 12.5px;
        font-weight: 500;
        padding: 3px 7px;
        border-radius: var(--rs);
      }
      .qlab .price-change.up { color: var(--green); background: var(--green-soft); }
      .qlab .price-change.down { color: var(--red); background: var(--red-soft); }

      .qlab .day-chips { display: flex; gap: 20px; margin-top: 14px; flex-wrap: wrap; }
      .qlab .day-chip { font-size: 12px; }
      .qlab .day-chip .k { color: var(--ink-faint); margin-right: 6px; }
      .qlab .day-chip .v { color: var(--ink-dim); font-family: 'IBM Plex Mono', monospace; }

      .qlab .fx-note {
        margin-top: 12px;
        font-size: 11.5px;
        color: var(--ink-faint);
        line-height: 1.55;
        max-width: 560px;
      }
      .qlab .fx-note b { color: var(--ink-dim); font-weight: 600; }

      .qlab .spark-wrap { width: 240px; margin-top: 16px; }
      .qlab .spark-label { font-size: 10.5px; color: var(--ink-faint); margin-bottom: 4px; }

      /* ---------- signal card ---------- */
      .qlab .signal-card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--r);
        padding: 17px 20px;
        min-width: 226px;
      }
      .qlab .signal-card.up { border-color: rgba(79, 184, 122, 0.3); }
      .qlab .signal-card.down { border-color: rgba(217, 105, 95, 0.3); }
      .qlab .signal-label { font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-faint); margin-bottom: 6px; }
      .qlab .signal-value {
        font-family: 'Fraunces', Georgia, serif;
        font-size: 30px;
        font-weight: 600;
        line-height: 1;
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .qlab .signal-arrow { font-size: 22px; }
      .qlab .signal-sub { font-size: 12px; color: var(--ink-dim); margin-top: 8px; }
      .qlab .confidence-bar { height: 4px; border-radius: 2px; background: var(--border-soft); margin-top: 11px; overflow: hidden; }
      .qlab .confidence-fill { height: 100%; }

      /* ---------- layout ---------- */
      .qlab .layout {
        max-width: var(--max);
        margin: 0 auto;
        padding: 26px 32px 60px 32px;
        display: grid;
        grid-template-columns: 1fr 300px;
        gap: 20px;
        align-items: start;
      }
      .qlab .main-col { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
      .qlab .side-col { display: flex; flex-direction: column; gap: 18px; }

      /* ---------- panel ---------- */
      .qlab .panel {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--r);
        padding: 18px 20px 8px 20px;
      }
      .qlab .panel-title-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 12px; flex-wrap: wrap; }
      .qlab .panel-title { font-family: 'Fraunces', Georgia, serif; font-size: 15.5px; font-weight: 600; }
      .qlab .panel-sub { font-size: 11px; color: var(--ink-faint); margin-top: 2px; }
      .qlab .tabs { display: flex; gap: 5px; }
      .qlab .tab-btn {
        background: transparent;
        border: 1px solid var(--border);
        color: var(--ink-dim);
        font-family: 'Inter', sans-serif;
        font-size: 11.5px;
        padding: 5px 11px;
        border-radius: var(--rs);
        cursor: pointer;
      }
      .qlab .tab-btn.active { color: var(--bg); background: var(--ink); border-color: var(--ink); }
      .qlab .legend-row { display: flex; gap: 18px; font-size: 11.5px; color: var(--ink-dim); margin-bottom: 10px; }
      .qlab .legend-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 6px; }

      /* ---------- sidebar data table ---------- */
      .qlab .table-head {
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--ink-faint);
        padding-bottom: 8px;
        border-bottom: 1px solid var(--border);
      }
      .qlab .data-table { display: flex; flex-direction: column; }
      .qlab .data-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        padding: 8px 0;
        border-bottom: 1px solid var(--border-soft);
        font-size: 12px;
      }
      .qlab .data-row:last-child { border-bottom: none; }
      .qlab .data-row .k { color: var(--ink-faint); }
      .qlab .data-row .v { font-family: 'IBM Plex Mono', monospace; color: var(--ink); font-weight: 500; }
      .qlab .data-row .v.up { color: var(--green); }
      .qlab .data-row .v.down { color: var(--red); }

      /* ---------- methodology card ---------- */
      .qlab .method-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 11px; }
      .qlab .method-list li { display: flex; gap: 10px; font-size: 12px; color: var(--ink-dim); line-height: 1.55; }
      .qlab .method-num {
        flex: none;
        width: 18px; height: 18px;
        border-radius: 4px;
        background: var(--surface-2);
        border: 1px solid var(--border);
        color: var(--ink-faint);
        font-family: 'IBM Plex Mono', monospace;
        font-size: 10px;
        display: flex; align-items: center; justify-content: center;
      }
      .qlab .method-list b { color: var(--ink); font-weight: 600; }

      .qlab .disclaimer-box {
        font-size: 11px;
        color: var(--ink-faint);
        line-height: 1.6;
        padding-top: 12px;
        margin-top: 4px;
        border-top: 1px solid var(--border-soft);
      }
      .qlab .disclaimer-box b { color: var(--gold); font-weight: 600; }

      /* ---------- footer ---------- */
      .qlab .footer { border-top: 1px solid var(--border-soft); padding: 16px 32px; }
      .qlab .footer-inner {
        max-width: var(--max);
        margin: 0 auto;
        display: flex;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 11px;
        color: var(--ink-faint);
      }

      .qlab .center-msg {
        max-width: var(--max);
        margin: 0 auto;
        padding: 110px 32px;
        text-align: center;
        color: var(--ink-faint);
        font-size: 13px;
      }
      .qlab .center-msg .big { color: var(--ink); font-size: 16px; margin-bottom: 10px; font-family: 'Fraunces', serif; font-weight: 600; }
      .qlab .center-msg code {
        background: var(--surface);
        border: 1px solid var(--border);
        padding: 2px 7px;
        border-radius: var(--rs);
        color: var(--green);
        font-family: 'IBM Plex Mono', monospace;
      }
      .qlab .center-msg button {
        margin-top: 16px;
        background: transparent;
        border: 1px solid var(--border);
        color: var(--ink-dim);
        font-size: 12px;
        padding: 6px 14px;
        border-radius: var(--rs);
        cursor: pointer;
      }

      @media (max-width: 900px) {
        .qlab .layout { grid-template-columns: 1fr; }
        .qlab .nav-links { display: none; }
      }
      @media (max-width: 640px) {
        .qlab .instrument-row { flex-direction: column; }
        .qlab .signal-card { width: 100%; }
      }
    `}</style>
  );
}

function DataRow({ k, v, tone }) {
  return (
    <div className="data-row">
      <span className="k">{k}</span>
      <span className={`v ${tone || ""}`}>{v}</span>
    </div>
  );
}

function CurrencyNote({ ticker, currency, exchange }) {
  if (currency === "BRL") {
    return (
      <div className="fx-note">
        cotação nativa em reais ({exchange || "B3"}) — ativo listado direto na bolsa
        brasileira, sem conversão de câmbio nem BDR envolvido.
      </div>
    );
  }
  return (
    <div className="fx-note">
      cotação original: {exchange || "Nasdaq"}, em dólar (USD).{" "}
      {ticker === "NVDA" ? (
        <>Se você pesquisou em reais e viu um valor bem menor, é o BDR <b>NVDC34</b> na
          B3 — 1 ação NVDA equivale a <b>48 BDRs</b>, não é a mesma unidade fracionada 1:1.</>
      ) : (
        <>Se esse ativo tiver BDR na B3, a proporção costuma ser diferente de 1:1 —
          não compare os preços direto sem checar a razão de conversão.</>
      )}
    </div>
  );
}

export default function SignalDashboard() {
  const [tab, setTab] = useState("equity");
  const [manifest, setManifest] = useState([]);
  const [ticker, setTicker] = useState(null);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    fetch(`/data/manifest.json?t=${Date.now()}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        setManifest(list);
        const stored = typeof window !== "undefined" ? localStorage.getItem(LS_KEY) : null;
        const fallback = list.find((m) => m.ticker === "NVDA")?.ticker || list[0]?.ticker || "NVDA";
        const initial = list.find((m) => m.ticker === stored)?.ticker || fallback;
        setTicker(initial);
      })
      .catch(() => setTicker("NVDA"));
  }, []);

  useEffect(() => {
    if (!ticker) return;
    setLoading(true);
    setError(null);
    fetch(`/data/${ticker}.json?t=${Date.now()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setResults(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [ticker, reloadKey]);

  const handleTickerChange = (e) => {
    const t = e.target.value;
    setTicker(t);
    if (typeof window !== "undefined") localStorage.setItem(LS_KEY, t);
  };

  const importanceData = useMemo(() => {
    if (!results) return [];
    return Object.entries(results.feature_importances)
      .slice(0, 8)
      .map(([name, value]) => ({ name, value }));
  }, [results]);

  const equityData = useMemo(() => {
    if (!results) return [];
    return results.equity_curve.filter((_, i) => i % 3 === 0 || i === results.equity_curve.length - 1);
  }, [results]);

  const priceChartData = useMemo(() => {
    if (!results?.recent_prices) return [];
    return results.recent_prices.map((p) => ({ ...p, dateShort: fmtDateShort(p.date) }));
  }, [results]);

  const NavBar = ({ dataSourceLabel }) => (
    <div className="navbar">
      <div className="navbar-inner">
        <div className="brand">
          <span className="brand-mark">QL</span>
          Quant Lab
        </div>
        <select className="ticker-select" value={ticker || ""} onChange={handleTickerChange}>
          {manifest.length === 0 && <option value="">carregando ativos...</option>}
          {manifest.map((m) => (
            <option key={m.ticker} value={m.ticker}>
              {m.ticker} — {m.company_name}
            </option>
          ))}
        </select>
        <div className="nav-links">
          <a href="#chart">Gráfico</a>
          <a href="#backtest">Backtest</a>
          <a href="#methodology">Metodologia</a>
        </div>
        <div className="nav-right">
          <span><span className="live-dot" />{dataSourceLabel}</span>
          <button className="refresh-btn" onClick={() => setReloadKey((k) => k + 1)}>↻ atualizar</button>
        </div>
      </div>
    </div>
  );

  if (loading || !results) {
    return (
      <div className="qlab">
        <GlobalStyle />
        <NavBar dataSourceLabel={error ? "sem dados" : "carregando..."} />
        <div className="center-msg">
          {error ? (
            <>
              <div className="big">não achei os dados de {ticker}</div>
              Rode <code>./update_signal.sh {ticker || "NVDA"}</code> na raiz do projeto.
              <br />
              <button onClick={() => setReloadKey((k) => k + 1)}>tentar de novo</button>
            </>
          ) : (
            <div className="big">carregando sinal...</div>
          )}
        </div>
      </div>
    );
  }

  const r = results;
  const currency = r.currency || "USD";
  const up = r.latest_prediction.signal === "UP";
  const tone = up ? "up" : "down";
  const dayUp = (r.daily_change_pct ?? 0) >= 0;
  const hasRecent = Array.isArray(r.recent_prices) && r.recent_prices.length > 1;
  const sourceLabel =
    r.data_source === "yahoo_finance" ? "dados reais · yahoo finance"
    : r.data_source === "alpha_vantage" ? "dados reais · alpha vantage"
    : r.data_source === "cache" ? "dados reais · em cache"
    : "dados sintéticos (demo)";

  return (
    <div className="qlab">
      <GlobalStyle />
      <NavBar dataSourceLabel={sourceLabel} />

      <div className="instrument">
        <div className="instrument-inner">
          <div className="breadcrumb">
            Mercados / Ações / <b>{r.ticker}</b>
          </div>

          <div className="instrument-row">
            <div className="instrument-left">
              <div className="name-row">
                <span className="company-name serif">{r.ticker}</span>
                <span className="ticker-pill">{r.model_type === "logistic" ? "logistic regression" : "random forest"}</span>
              </div>
              {r.company_name && <div className="company-full">{r.company_name}</div>}

              {r.last_close !== undefined && (
                <div className="price-row">
                  <span className="price-now">{fmtPrice(r.last_close, currency)}</span>
                  <span className={`price-change ${dayUp ? "up" : "down"}`}>
                    {fmtSignedPct(r.daily_change_pct)} hoje
                  </span>
                </div>
              )}

              {r.today && (
                <div className="day-chips">
                  <span className="day-chip"><span className="k">abertura</span><span className="v">{fmtPrice(r.today.open, currency)}</span></span>
                  <span className="day-chip"><span className="k">máxima</span><span className="v">{fmtPrice(r.today.high, currency)}</span></span>
                  <span className="day-chip"><span className="k">mínima</span><span className="v">{fmtPrice(r.today.low, currency)}</span></span>
                  <span className="day-chip"><span className="k">volume</span><span className="v">{fmtVolume(r.today.volume)}</span></span>
                  <span className="day-chip"><span className="k">atualizado</span><span className="v">{fmtDateLong(r.latest_prediction.date)}</span></span>
                </div>
              )}

              <CurrencyNote ticker={r.ticker} currency={currency} exchange={r.exchange} />

              {hasRecent && (
                <div className="spark-wrap">
                  <div className="spark-label">últimos {r.recent_prices.length} pregões</div>
                  <ResponsiveContainer width="100%" height={40}>
                    <LineChart data={r.recent_prices} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
                      <Line type="monotone" dataKey="close" stroke={dayUp ? "#4fb87a" : "#d9695f"} strokeWidth={1.6} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className={`signal-card ${tone}`}>
              <div className="signal-label">previsão · próximos {r.horizon_days} pregões</div>
              <div className="signal-value" style={{ color: up ? "#4fb87a" : "#d9695f" }}>
                <span className="signal-arrow">{up ? "↑" : "↓"}</span>
                {up ? "Alta" : "Baixa"}
              </div>
              <div className="signal-sub">
                probabilidade de subir: <b className="mono">{fmtPct(r.latest_prediction.prob_up)}</b>
              </div>
              <div className="confidence-bar">
                <div className="confidence-fill" style={{ width: fmtPct(r.latest_prediction.confidence, 0), background: up ? "#4fb87a" : "#d9695f" }} />
              </div>
              <div className="signal-sub">confiança do modelo: {fmtPct(r.latest_prediction.confidence)}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="layout">
        <div className="main-col">
          <section id="chart" className="panel">
            <div className="panel-title-row">
              <div>
                <div className="panel-title">Histórico de preço</div>
                <div className="panel-sub">fechamento ajustado · últimos {r.recent_prices?.length ?? 0} pregões</div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={215}>
              <AreaChart data={priceChartData} margin={{ top: 4, right: 4, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradPrice" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={dayUp ? "#4fb87a" : "#d9695f"} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={dayUp ? "#4fb87a" : "#d9695f"} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#181e17" vertical={false} />
                <XAxis dataKey="dateShort" tick={{ fill: "#5c6558", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "#212820" }} minTickGap={40} />
                <YAxis tick={{ fill: "#5c6558", fontSize: 10 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} tickFormatter={(v) => fmtMoneyCompact(v, currency)} width={54} />
                <Tooltip
                  contentStyle={{ background: "#12160f", border: "1px solid #212820", borderRadius: 6, fontSize: 11 }}
                  labelStyle={{ color: "#92a08c" }}
                  formatter={(v) => [fmtPrice(v, currency), "fechamento"]}
                />
                <Area type="monotone" dataKey="close" stroke={dayUp ? "#4fb87a" : "#d9695f"} fill="url(#gradPrice)" strokeWidth={1.75} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </section>

          <section id="backtest" className="panel">
            <div className="panel-title-row">
              <div>
                <div className="panel-title">Backtest fora da amostra</div>
                <div className="panel-sub">estratégia do modelo vs. comprar e segurar</div>
              </div>
              <div className="tabs">
                <button className={`tab-btn ${tab === "equity" ? "active" : ""}`} onClick={() => setTab("equity")}>equity</button>
                <button className={`tab-btn ${tab === "features" ? "active" : ""}`} onClick={() => setTab("features")}>features</button>
              </div>
            </div>

            {tab === "equity" && (
              <>
                <div className="legend-row">
                  <span><span className="legend-dot" style={{ background: "#4fb87a" }} />estratégia (modelo)</span>
                  <span><span className="legend-dot" style={{ background: "#4a544a" }} />comprar e segurar</span>
                </div>
                <ResponsiveContainer width="100%" height={215}>
                  <AreaChart data={equityData} margin={{ top: 4, right: 4, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradStrategy" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4fb87a" stopOpacity={0.24} />
                        <stop offset="100%" stopColor="#4fb87a" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#181e17" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "#5c6558", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "#212820" }} minTickGap={40} />
                    <YAxis tick={{ fill: "#5c6558", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => fmtMoneyCompact(v, currency)} width={54} />
                    <Tooltip
                      contentStyle={{ background: "#12160f", border: "1px solid #212820", borderRadius: 6, fontSize: 11 }}
                      labelStyle={{ color: "#92a08c" }}
                      formatter={(v, name) => [fmtMoneyCompact(v, currency), name === "strategy" ? "estratégia" : "comprar e segurar"]}
                    />
                    <Area type="monotone" dataKey="buy_hold" stroke="#4a544a" fill="none" strokeWidth={1.4} dot={false} />
                    <Area type="monotone" dataKey="strategy" stroke="#4fb87a" fill="url(#gradStrategy)" strokeWidth={1.75} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </>
            )}

            {tab === "features" && (
              <ResponsiveContainer width="100%" height={215}>
                <BarChart data={importanceData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid stroke="#181e17" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#5c6558", fontSize: 10 }} axisLine={{ stroke: "#212820" }} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fill: "#eef1e9", fontSize: 11 }} width={112} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#12160f", border: "1px solid #212820", borderRadius: 6, fontSize: 11 }}
                    formatter={(v) => [v.toFixed(4), "importância"]}
                  />
                  <Bar dataKey="value" radius={[0, 3, 3, 0]}>
                    {importanceData.map((_, i) => (
                      <Cell key={i} fill={i === 0 ? "#4fb87a" : "#333c34"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
            <div style={{ height: 10 }} />
          </section>

          <section id="methodology" className="panel">
            <div className="panel-title-row">
              <div>
                <div className="panel-title">Metodologia</div>
                <div className="panel-sub">como o sinal é gerado, passo a passo</div>
              </div>
            </div>
            <ol className="method-list">
              <li><span className="method-num">1</span><span><b>Dados</b> — preço diário (Yahoo Finance) e indicadores técnicos: médias móveis, RSI, momentum, volatilidade, volume.</span></li>
              <li><span className="method-num">2</span><span><b>Alvo</b> — classificação binária: o retorno acumulado dos próximos {r.horizon_days} pregões vai ser positivo?</span></li>
              <li><span className="method-num">3</span><span><b>Modelo</b> — {r.model_type === "logistic" ? "regressão logística" : "random forest (300 árvores)"}, treinado com split cronológico (sem embaralhar, pra não vazar dado do futuro).</span></li>
              <li><span className="method-num">4</span><span><b>Backtest</b> — simula comprar quando o modelo tem confiança ≥ 55%, compara com comprar e segurar. Sem custo de corretagem ou slippage.</span></li>
            </ol>
            <div className="disclaimer-box">
              <b>Não é recomendação de investimento.</b> Projeto educacional de ML aplicado a finanças.
              {r.data_source === "synthetic" && " Os dados usados aqui são sintéticos (random walk) — sem conexão com o preço real."}
              {r.data_source !== "synthetic" && " Mercado é ruído em boa parte do tempo — trate esse sinal como um experimento, não como conselho financeiro."}
            </div>
          </section>
        </div>

        <div className="side-col">
          <div className="panel">
            <div className="panel-title-row"><div className="panel-title">Métricas do modelo</div></div>
            <div className="data-table">
              <DataRow k="acurácia (teste)" v={fmtPct(r.model_metrics.accuracy)} />
              <DataRow k="baseline (sempre subir)" v={fmtPct(r.model_metrics.baseline_positive_rate)} />
              <DataRow k="precisão" v={fmtPct(r.model_metrics.precision)} />
              <DataRow k="recall" v={fmtPct(r.model_metrics.recall)} />
              <DataRow k="ROC AUC" v={fmtNum(r.model_metrics.roc_auc)} />
              <DataRow k="amostras treino" v={r.model_metrics.n_train} />
              <DataRow k="amostras teste" v={r.model_metrics.n_test} />
            </div>
          </div>

          <div className="panel">
            <div className="panel-title-row"><div className="panel-title">Resultado do backtest</div></div>
            <div className="data-table">
              <DataRow k="retorno estratégia" v={fmtPct(r.backtest_metrics.total_return_strategy)} tone={r.backtest_metrics.total_return_strategy >= 0 ? "up" : "down"} />
              <DataRow k="retorno comprar e segurar" v={fmtPct(r.backtest_metrics.total_return_buy_hold)} tone={r.backtest_metrics.total_return_buy_hold >= 0 ? "up" : "down"} />
              <DataRow k="win rate" v={fmtPct(r.backtest_metrics.win_rate)} />
              <DataRow k="nº de trades" v={r.backtest_metrics.n_trades} />
              <DataRow k="sharpe aprox." v={fmtNum(r.backtest_metrics.sharpe_approx)} />
            </div>
          </div>

          <div className="panel">
            <div className="panel-title-row"><div className="panel-title">Top features</div></div>
            <div className="data-table">
              {importanceData.slice(0, 5).map((f) => (
                <DataRow key={f.name} k={f.name.replaceAll("_", " ")} v={f.value.toFixed(3)} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="footer">
        <div className="footer-inner">
          <span>Quant Lab · pipeline config → data → features → model → backtest</span>
          <span>ticker {r.ticker} · atualizado em {fmtDateLong(r.latest_prediction.date)}</span>
        </div>
      </div>
    </div>
  );
}
