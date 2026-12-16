"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "./icons";

const tickers = [
  { key: "SESSIONS", value: "1,284", change: "+12.4%", up: true },
  { key: "RECALL@10", value: "94.2%", change: "+3.1%", up: true },
  { key: "CONTEXT P95", value: "18ms", change: "−2ms", up: true },
  { key: "EMBED QUEUE", value: "0", change: "draining", up: true },
  { key: "CONSENSUS", value: "n1", change: "leader", up: true },
  { key: "MEMORIES", value: "48.2K", change: "+812", up: true },
];

const droppedRows: Array<[string, string, number]> = [
  ["0.482", "notes", 78],
  ["0.451", "draft", 66],
  ["0.429", "faq", 54],
  ["0.407", "logs", 46],
  ["0.382", "misc", 38],
  ["0.361", "old", 29],
  ["0.344", "tmp", 18],
];

const packedRows: Array<[string, string, number]> = [
  ["0.941", "refund", 92],
  ["0.918", "policy", 84],
  ["0.902", "runbook", 76],
  ["0.887", "prefs", 68],
  ["0.863", "billing", 58],
  ["0.842", "SLA", 46],
  ["0.821", "region", 34],
];

const candles: Array<[number, number, number, number, number, boolean]> = [
  [12, 86, 74, 90, 76, true],
  [28, 74, 64, 78, 66, true],
  [44, 64, 70, 72, 58, false],
  [60, 70, 56, 72, 54, true],
  [76, 56, 62, 64, 50, false],
  [92, 62, 48, 64, 46, true],
  [108, 48, 54, 56, 44, false],
  [124, 54, 42, 56, 40, true],
  [140, 42, 46, 50, 36, false],
  [156, 46, 34, 48, 32, true],
  [172, 34, 28, 38, 26, true],
  [188, 28, 32, 34, 24, false],
  [204, 32, 22, 34, 20, true],
];

const chartPoints =
  "12,74 28,64 44,70 60,56 76,62 92,48 108,54 124,42 140,46 156,34 172,28 188,32 204,22";

const contextLines = [
  {
    tag: "Fact",
    text: "Customer is on the Scale plan.",
    score: "pinned",
    tokens: "148t",
  },
  {
    tag: "Fact",
    text: "All times are reported in UTC.",
    score: "pinned",
    tokens: "96t",
  },
  {
    tag: "Memory",
    text: "Refund window is 30 days from activation.",
    score: "0.94",
    tokens: "486t",
  },
  {
    tag: "Memory",
    text: "Escalate billing disputes to the finance desk.",
    score: "0.91",
    tokens: "512t",
  },
  {
    tag: "Memory",
    text: "Customer renewed on 12 March.",
    score: "0.89",
    tokens: "194t",
  },
  {
    tag: "Memory",
    text: "Billing contact is dana@acme.io.",
    score: "0.87",
    tokens: "268t",
  },
  {
    tag: "Memory",
    text: "Invoice #1042 was disputed in April.",
    score: "0.84",
    tokens: "342t",
  },
  {
    tag: "Memory",
    text: "Refund was approved by the finance desk.",
    score: "0.82",
    tokens: "296t",
  },
  {
    tag: "Memory",
    text: "Customer prefers email over phone.",
    score: "0.79",
    tokens: "174t",
  },
  {
    tag: "Memory",
    text: "Region is us-east-1 for this workspace.",
    score: "0.76",
    tokens: "208t",
  },
  {
    tag: "Memory",
    text: "SLA credits apply after 99.9% uptime.",
    score: "0.74",
    tokens: "384t",
  },
  {
    tag: "Memory",
    text: "Workspace has SSO enforced for all seats.",
    score: "0.71",
    tokens: "452t",
  },
  {
    tag: "Memory",
    text: "Customer asked for a copy of the invoice.",
    score: "0.69",
    tokens: "226t",
  },
  {
    tag: "user",
    text: "How long do they have to request a refund?",
    score: "",
    tokens: "142t",
  },
  {
    tag: "assistant",
    text: "They have 30 days from activation.",
    score: "",
    tokens: "186t",
  },
  {
    tag: "user",
    text: "And who approves the credit?",
    score: "",
    tokens: "118t",
  },
];

function BookRows({
  rows,
  tone,
}: {
  rows: Array<[string, string, number]>;
  tone: "ask" | "bid";
}) {
  return (
    <>
      {rows.map(([score, label, width], index) => (
        <div className="book-row" key={`${tone}-${label}`}>
          <div
            className={`book-bar ${
              tone === "ask" ? "book-bar-ask" : "book-bar-bid"
            }`}
            style={{
              width: `${width}%`,
              animationDelay: `${(index * 0.37) % 1.8}s`,
              animationDuration: `${2.6 + (index % 4) * 0.5}s`,
            }}
          />
          <span
            className={tone === "ask" ? "book-price-ask" : "book-price-bid"}
          >
            {score}
          </span>
          <span className="book-size">{label}</span>
        </div>
      ))}
    </>
  );
}

export function HeroShowcase() {
  const [topScore, setTopScore] = useState({ value: 0.942, dir: 1 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setTopScore((current) => {
        const delta = (Math.random() - 0.48) * 0.012;
        const next = Math.max(0.88, Math.min(0.99, current.value + delta));
        return { value: next, dir: next >= current.value ? 1 : -1 };
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="showcase">
      <div className="oct-orb oct-orb-green" aria-hidden="true" />
      <div className="oct-orb oct-orb-red" aria-hidden="true" />
      <div className="oct-stage-grid-bg" aria-hidden="true" />

      <div className="ticker-strip">
        <div className="ticker-track">
          {[...tickers, ...tickers].map((item, index) => (
            <span
              className="ticker-item"
              key={`${item.key}-${index}`}
              aria-hidden={index >= tickers.length}
            >
              <span className="ticker-key">{item.key}</span>
              <span className="ticker-val">{item.value}</span>
              <span className={item.up ? "ticker-up" : "ticker-down"}>
                {item.change}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="showcase-grid">
        <div className="book-panel">
          <div className="book-head">
            <span className="book-title">Recall pool</span>
            <span className="live-badge">
              <span className="live-dot" aria-hidden="true" />
              LIVE
            </span>
          </div>
          <BookRows rows={droppedRows} tone="ask" />
          <div className="book-mid">
            <span className={`book-last ${topScore.dir === 1 ? "" : "down"}`}>
              {topScore.value.toFixed(3)}
            </span>
            <span className="book-spread">top match</span>
          </div>
          <BookRows rows={packedRows} tone="bid" />
        </div>

        <div className="showcase-center">
          <div className="app-window" role="img" aria-label="Substrate context inspector preview">
            <div className="win-chrome">
              <div className="win-dots" aria-hidden="true">
                <span className="win-dot win-dot-red" />
                <span className="win-dot win-dot-amber" />
                <span className="win-dot win-dot-green" />
              </div>
              <span className="win-title">substrate / context-inspector</span>
              <span className="win-live">LIVE</span>
            </div>
            <div className="win-body">
              <div className="win-main">
                <div className="win-main-head">
                  <div>
                    <p className="win-main-title">Context Inspector</p>
                    <p className="win-main-sub">
                      atlas-support · agent-7 · request 8f31
                    </p>
                  </div>
                  <span className="win-query">q_7f2c…</span>
                </div>
                <div className="win-params">
                  <span className="win-param">
                    budget <b>8,000</b>
                  </span>
                  <span className="win-param">
                    threshold <b>0.70</b>
                  </span>
                  <span className="win-param">
                    top_k <b>10</b>
                  </span>
                  <span className="win-param">
                    rerank <b>on</b>
                  </span>
                </div>
                <div className="win-context">
                  {contextLines.map((line, index) => (
                    <div className="win-line" key={`${line.tag}-${index}`}>
                      <span className="win-line-no">{index + 1}</span>
                      <span
                        className={`win-line-tag ${line.tag.toLowerCase()}`}
                      >
                        {line.tag}
                      </span>
                      <span className="win-line-text">{line.text}</span>
                      {line.score ? (
                        <span className="win-line-score">{line.score}</span>
                      ) : null}
                      <span className="win-line-tokens">{line.tokens}</span>
                    </div>
                  ))}
                </div>
                <div className="win-budget">
                  <div className="win-budget-head">
                    <span>CONTEXT BUDGET</span>
                    <span>
                      <b>5,214</b> / 8,000
                    </span>
                  </div>
                  <div className="win-budget-bar">
                    <span
                      className="win-budget-seg"
                      style={{ width: "3%", background: "var(--color-green)" }}
                    />
                    <span
                      className="win-budget-seg"
                      style={{ width: "44%", background: "var(--color-amber)" }}
                    />
                    <span
                      className="win-budget-seg"
                      style={{ width: "6%", background: "#7aa2f7" }}
                    />
                    <span
                      className="win-budget-seg"
                      style={{
                        width: "12%",
                        background: "var(--color-text-dim)",
                        opacity: 0.4,
                      }}
                    />
                  </div>
                  <div className="win-budget-legend">
                    <span>
                      <span
                        className="win-legend-dot"
                        style={{ background: "var(--color-green)" }}
                      />
                      facts 244t
                    </span>
                    <span>
                      <span
                        className="win-legend-dot"
                        style={{ background: "var(--color-amber)" }}
                      />
                      long-term 3.5k
                    </span>
                    <span>
                      <span
                        className="win-legend-dot"
                        style={{ background: "#7aa2f7" }}
                      />
                      recent 446t
                    </span>
                    <span>35% free</span>
                  </div>
                </div>
                <div className="win-foot">
                  <span>query_id q_7f2c… · ttl 300s</span>
                  <span className="win-feedback">
                    <CheckIcon size={8} /> outcome +1
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div
            className="float-chip float-chip-left"
            style={{ animationDelay: "0.6s" }}
          >
            <p className="chip-label">RECALLED</p>
            <p className="chip-value green">+3 memories</p>
          </div>
          <div
            className="float-chip float-chip-right"
            style={{ animationDelay: "2.1s" }}
          >
            <p className="chip-label">CONTEXT</p>
            <p className="chip-value">5.2k / 8k tok</p>
          </div>
        </div>

        <div className="side-col">
          <div className="side-card">
            <div className="chart-head">
              <span className="chart-title">RECALL@10 · 24h</span>
              <span className="live-dot" aria-hidden="true" />
            </div>
            <svg
              viewBox="0 0 220 120"
              className="recall-chart"
              role="img"
              aria-label="Recall precision trending upward over 24 hours"
            >
              <line
                x1="0"
                x2="220"
                y1="22"
                y2="22"
                stroke="var(--color-text-dim)"
                strokeWidth="1"
                strokeDasharray="3 4"
                opacity="0.6"
              />
              {candles.map(([x, open, close, high, low, up], index) => (
                <g key={`candle-${index}`}>
                  <line
                    x1={x}
                    x2={x}
                    y1={high}
                    y2={low}
                    stroke={up ? "var(--color-green)" : "var(--color-red)"}
                    strokeWidth="1.5"
                  />
                  <rect
                    x={x - 4}
                    y={Math.min(open, close)}
                    width="8"
                    height={Math.max(2, Math.abs(open - close))}
                    rx="1"
                    fill={up ? "var(--color-green)" : "var(--color-red)"}
                  />
                </g>
              ))}
              <polyline
                points={chartPoints}
                fill="none"
                stroke="var(--color-green)"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="oct-chart-line"
              />
              <circle
                cx="204"
                cy="22"
                r="3.5"
                fill="var(--color-green)"
              />
              <circle
                cx="204"
                cy="22"
                r="3.5"
                fill="none"
                stroke="var(--color-green)"
              >
                <animate
                  attributeName="r"
                  values="3.5;9"
                  dur="1.6s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.8;0"
                  dur="1.6s"
                  repeatCount="indefinite"
                />
              </circle>
            </svg>
          </div>

          <div className="stat-card">
            <div className="stat-card-row">
              <div>
                <p className="stat-label">MEMORIES</p>
                <p className="stat-value">48,214</p>
              </div>
              <span className="feature-stat">+812</span>
            </div>
            <p className="stat-sub">across 1,284 active sessions</p>
          </div>

          <div className="stat-card">
            <div className="stat-split">
              <div>
                <p className="stat-label">VERIFIED</p>
                <p className="stat-value green">82.4%</p>
              </div>
              <div>
                <p className="stat-label">REWEIGHTS</p>
                <p className="stat-value">1,284</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
