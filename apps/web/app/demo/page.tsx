import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Demo",
  description:
    "A guided run through the real Substrate API: create a session, assemble budgeted context, teach retrieval with feedback, build and share a knowledge graph, close the outcome loop, and read the metrics.",
};

type Stage = {
  title: string;
  description: string;
  purpose: string;
};

const stages: Stage[] = [
  {
    title: "Create a session and pin a fact",
    description:
      "Create a UUID session with an optional agent_id, then pin a core fact. The id scopes every later message, vector, graph edge, score, and decision; the pinned fact is exempt from trimming and always appears first in context.",
    purpose:
      "Isolate each conversation and keep hard constraints that must never be forgotten.",
  },
  {
    title: "Add messages and a question",
    description:
      "Post a short conversation about Alice and a final question. Each write returns 204 before embedding starts; background workers build vectors and extract entities while the recent window trims user and assistant turns together.",
    purpose:
      "Keep the write path fast and let recall fill in behind the scenes.",
  },
  {
    title: "Inspect recall and assemble context",
    description:
      "Search the raw vectors, then request budgeted context. Pinned facts lead, recalled memories fill what remains, and recent turns complete the prompt. The response returns a query_id linking that context to later feedback.",
    purpose:
      "See exactly what the model would read, in a prompt that cannot overflow its window.",
  },
  {
    title: "Teach retrieval with feedback",
    description:
      "Send explicit positive feedback for the PostgreSQL memory six times, then assemble context again. Its EMA score rises from 0 toward +1 and the reranker moves it from fifth to third among the Memory lines.",
    purpose:
      "Show that feedback changes what retrieval surfaces next, not just a counter.",
  },
  {
    title: "Build the knowledge graph",
    description:
      "Read the session graph: entities such as Alice, Northwind Labs, Berlin, PostgreSQL, and Bob, plus typed edges works_at, lives_in, likes, and knows. Then follow a neighbor and a shortest path.",
    purpose:
      "Show structured facts an agent can traverse for multi-hop answers, not just similarity matches.",
  },
  {
    title: "Share memory across agents",
    description:
      "Mark the session Shared to merge its graph into the global graph, add a second agent's session that also mentions Northwind Labs, then inspect provenance and a global path.",
    purpose:
      "Share knowledge across agents while every claim stays attributable to its sources.",
  },
  {
    title: "Close the outcome loop",
    description:
      "Record a decision tied to a fresh query_id, attach the action taken, and report a real outcome. Every memory in that context is reweighted through the same EMA, and reliability and win-rate stats update.",
    purpose:
      "Learn from whether the decision worked, not from another model's opinion.",
  },
  {
    title: "Read metrics and clean up",
    description:
      "Scrape Prometheus counters for messages, context requests, feedback, extraction, reranks, and outcomes, then delete the sessions and stop the API.",
    purpose:
      "Verify every layer moved and reset the in-memory server for a clean run.",
  },
];

const labs: Stage[] = [
  {
    title: "Compaction and summaries",
    description:
      "Restart with a low consolidation threshold, add six messages, and read the stored summary. Only the newest turns stay in the recent window while older messages remain searchable as vectors. Summaries are stored for inspection and are not automatically injected into context.",
    purpose:
      "Keep long conversations inside a bounded working set without losing long-term recall.",
  },
  {
    title: "Three-node cluster and time travel",
    description:
      "Start three Raft nodes with a SQLite log, write through any node, create a named checkpoint, change the session, then reconstruct state at the checkpoint and diff the two indexes.",
    purpose:
      "Verify leader routing and replication, and audit exactly what an agent knew earlier.",
  },
  {
    title: "Real semantic embeddings",
    description:
      "Switch embeddings, knowledge extraction, and summarization to OpenAI, then search a paraphrase that shares no keywords with the stored message.",
    purpose: "Move from deterministic lexical matching to semantic recall.",
  },
  {
    title: "Precision benchmark",
    description:
      "Run the seeded 60-trial benchmark comparing verified outcome feedback, placebo feedback, and no feedback across 120 query observations.",
    purpose:
      "Measure whether feedback changes retrieval precision in your configuration. On mock embeddings the delta can be 0.00 pp; treat it as a measurement, not a promised lift.",
  },
];

export default function DemoPage() {
  return (
    <main className="page-main" id="main">
      <p className="page-eyebrow">Demo</p>
      <h1 className="page-title">The memory loop, end to end.</h1>
      <p className="page-intro">
        A guided run through the real Substrate API on your machine. Eight
        stages take a conversation from its first message to shared, verified
        memory. No cloud account, database, or API key.
      </p>
      <div className="page-meta">
        <span className="meta-pill">
          <span className="dot" aria-hidden="true" />
          {stages.length} stages
        </span>
        <span className="meta-pill">{labs.length} optional labs</span>
        <span className="meta-pill">about 20-30 minutes</span>
        <span className="meta-pill">offline by default</span>
      </div>

      <section className="demo-start" id="before-you-start">
        <div className="demo-start-head">
          <span className="feature-label">Run it locally</span>
          <h2 className="demo-start-title">Before you start</h2>
        </div>
        <ol className="demo-start-steps">
          <li>
            <span className="demo-start-num">01</span>
            <p>
              From the repository root, run <code>bun install</code> with Bun
              1.3 or newer.
            </p>
          </li>
          <li>
            <span className="demo-start-num">02</span>
            <p>
              In <code>apps/api</code>, start the server with{" "}
              <code>bun src/index.ts</code>. It listens on{" "}
              <code>http://localhost:3000</code>.
            </p>
          </li>
          <li>
            <span className="demo-start-num">03</span>
            <p>
              In a second terminal, confirm{" "}
              <code>http://localhost:3000/health</code> returns 200.
            </p>
          </li>
        </ol>
        <p className="demo-start-note">
          Mock embeddings and the mock extractor are the defaults, so the
          walkthrough runs offline. Single-mode data lives in memory: restarting
          the API clears every session, graph edge, and learned score.
        </p>
      </section>

      <ol className="feature-list">
        {stages.map((stage, index) => (
          <li className="feature-row" key={stage.title}>
            <span className="feature-num">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="feature-copy">
              <h2 className="feature-title">{stage.title}</h2>
              <p className="feature-desc">{stage.description}</p>
            </div>
            <div className="feature-purpose">
              <span className="feature-label">Purpose</span>
              <p>{stage.purpose}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="demo-labs" id="labs">
        <p className="page-eyebrow">Optional labs</p>
        <h2 className="demo-section-title">Go deeper, one layer at a time.</h2>
        <p className="page-intro">
          Each lab starts from a stopped server and is independent of the main
          walkthrough.
        </p>
        <ol className="feature-list">
          {labs.map((lab, index) => (
            <li className="feature-row" key={lab.title}>
              <span className="feature-num">
                {String.fromCharCode(65 + index)}
              </span>
              <div className="feature-copy">
                <h3 className="feature-title">{lab.title}</h3>
                <p className="feature-desc">{lab.description}</p>
              </div>
              <div className="feature-purpose">
                <span className="feature-label">Purpose</span>
                <p>{lab.purpose}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="page-ctas">
        <Link className="btn btn-primary" href="/core">
          Explore core
        </Link>
        <Link className="text-link" href="/">
          Back to home
        </Link>
      </div>
    </main>
  );
}
