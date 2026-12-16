import type { Metadata } from "next";
import Link from "next/link";
import { HeroShowcase } from "../components/hero-showcase";

export const metadata: Metadata = {
  title: "Substrate: Agent Memory Infrastructure",
  description:
    "Substrate is the memory layer for AI agents: durable sessions, token-budgeted context, vector recall, a shared knowledge graph, Raft consensus, and retrieval that learns from real outcomes.",
};

const features = [
  {
    stat: "4-tier",
    title: "Every kind of memory, one budget",
    body: "Core facts always lead. Vector recall fills what remains. Recent turns stay pair-safe, and consolidation keeps the working set bounded.",
  },
  {
    stat: "3-node",
    title: "Consensus in the write path",
    body: "Writes go through one leader, replicate to a majority, and persist to SQLite. Followers redirect to the leader; a surviving majority elects a replacement.",
  },
  {
    stat: "α 0.1",
    title: "Recall that learns from outcomes",
    body: "Every assembly mints a query_id. Feedback and real outcomes move those memories with an EMA, so the next rerank favors what actually worked.",
  },
  {
    stat: "1536d",
    title: "Embeddings without blocking writes",
    body: "Mock embeddings run offline; OpenAI is one switch away. Messages return before the embed finishes while a bounded pool fills cosine search.",
  },
];

export default function Home() {
  return (
    <main id="main">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow oct-fade-up">
            <span className="eyebrow-dot" aria-hidden="true" />
            SUBSTRATE · DISTRIBUTED AGENT MEMORY
          </span>
          <h1 className="hero-title oct-fade-up oct-fade-up-1">
            Remember everything. Surface what matters.
          </h1>
          <p className="hero-sub oct-fade-up oct-fade-up-2">
            Substrate is the memory layer for AI agents: durable sessions,
            budgeted context, a shared knowledge graph, and recall that learns.
          </p>
          <div className="hero-ctas oct-fade-up oct-fade-up-3">
            <Link className="btn btn-primary" href="/demo">
              Start the demo
            </Link>
            <Link className="btn btn-secondary" href="/core">
              Explore core
            </Link>
          </div>
        </div>
        <div className="showcase-wrap oct-fade-up oct-fade-up-4">
          <HeroShowcase />
        </div>
      </section>

      <section className="features" id="features">
        <div className="section-head">
          <p className="section-eyebrow">How the memory actually works</p>
          <h2 className="section-title">
            Built like memory infrastructure, not a vector demo.
          </h2>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <div className="feature-card" key={feature.title}>
              <span className="feature-stat">{feature.stat}</span>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
