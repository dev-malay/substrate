import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Core",
  description:
    "The core features of Substrate: isolated sessions, background embeddings, budgeted context assembly, adaptive retrieval, knowledge graphs, shared global memory, consolidation, history, the Outcome Verification Layer, Raft consensus, and observability.",
};

type Feature = {
  title: string;
  description: string;
  purpose: string;
};

const features: Feature[] = [
  {
    title: "Sessions and working memory",
    description:
      "Each conversation runs in an isolated UUID session. Messages, pinned facts, embeddings, graph edges, summaries, scores, and decisions are scoped to it; recent turns trim pair-safely while pinned facts stay exempt.",
    purpose:
      "Clean separation between conversations, with a coherent recent history and invariants that are never dropped.",
  },
  {
    title: "Background embeddings",
    description:
      "Message writes return before embedding and queue work for a bounded worker pool. Mock (deterministic, offline) and OpenAI providers share one interface, and vectors are searched by cosine similarity per session.",
    purpose:
      "A fast write path with real backpressure, plus an offline demo path and semantic recall in production.",
  },
  {
    title: "Budgeted context assembly",
    description:
      "The assembler packs pinned facts, recalled long-term memories, and recent turns into a hard max_tokens budget in that order, returning the prompt with a query_id for later attribution.",
    purpose:
      "A model-ready prompt that cannot overflow the window, with instructions given priority over recalled content.",
  },
  {
    title: "Adaptive retrieval",
    description:
      "Feedback and verified outcomes update per-memory EMA scores. A reranker blends those learned scores with normalized similarity over a widened candidate pool, then applies the similarity threshold and top_k.",
    purpose:
      "Retrieval improves with use: helpful memories rise, unhelpful ones fall, and current similarity still counts.",
  },
  {
    title: "Knowledge graph",
    description:
      "Background workers extract typed entities and directed relationships from messages into a per-session graph, exposed through neighbor, shortest-path, and JSON or DOT export endpoints.",
    purpose:
      "Structured facts an agent can traverse for multi-hop answers, not just lines it can match by similarity.",
  },
  {
    title: "Shared global memory",
    description:
      "A visibility switch merges a shared session's graph into a global graph with per-session provenance. In cluster mode, deleting a source removes only its contribution.",
    purpose:
      "Collective knowledge across agents while every shared claim stays attributable and removable.",
  },
  {
    title: "Consolidation",
    description:
      "Past the message threshold, older turns are summarized in the background and removed from the recent window. Their embeddings stay searchable; summaries are stored for inspection, not injected into prompts.",
    purpose:
      "Bounded working memory for long conversations without losing long-term recall.",
  },
  {
    title: "History and time travel",
    description:
      "In cluster mode, reconstruct a session's state at a retained log index, named checkpoint, or timestamp, and diff two points. Requests below the retention floor fail explicitly.",
    purpose: "Audit and replay exactly what an agent knew at a given moment.",
  },
  {
    title: "Outcome Verification Layer",
    description:
      "A decision records the query that informed it, attaches the actions taken, and closes with one real outcome. Success or failure reweights the recalled memories through the same EMA and reports per-memory reliability.",
    purpose:
      "A ground-truth loop that learns from whether decisions worked, not from another model's opinion.",
  },
  {
    title: "Raft consensus",
    description:
      "An in-process Raft core replicates writes through a SQLite-backed log with leader election, gRPC transport, snapshots, and follower redirects. Single mode applies the same writes directly.",
    purpose:
      "One ordered, durable history across nodes, from a local process to a three-node cluster.",
  },
  {
    title: "Observability",
    description:
      "Health and Prometheus metrics cover queues, embedding and retrieval latency, Raft state, shared memory, and outcome feedback. A seeded precision benchmark compares verified feedback against placebo.",
    purpose:
      "See where time goes and verify that retrieval precision actually improves.",
  },
];

export default function CorePage() {
  return (
    <main className="page-main" id="main">
      <p className="page-eyebrow">Core</p>
      <h1 className="page-title">What Substrate does.</h1>
      <p className="page-intro">
        Substrate is a distributed memory and retrieval system for AI agents.
        These are its core capabilities: what each one does, and why it exists.
      </p>
      <div className="page-meta">
        <span className="meta-pill">
          <span className="dot" aria-hidden="true" />
          {features.length} core features
        </span>
        <span className="meta-pill">single + cluster mode</span>
        <span className="meta-pill">offline by default</span>
      </div>

      <ol className="core-features">
        {features.map((feature, index) => (
          <li className="core-feature" key={feature.title}>
            <span className="core-feature-num">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="core-feature-copy">
              <h2 className="core-feature-title">{feature.title}</h2>
              <p className="core-feature-desc">{feature.description}</p>
            </div>
            <div className="core-feature-purpose">
              <span className="core-feature-label">Purpose</span>
              <p>{feature.purpose}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="page-ctas">
        <Link className="btn btn-primary" href="/demo">
          Run the guided demo
        </Link>
        <Link className="text-link" href="/">
          Back to home
        </Link>
      </div>
    </main>
  );
}
