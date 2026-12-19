import type { Metadata } from "next";
import Link from "next/link";
import { PlaygroundApp } from "./PlaygroundApp";
import "./playground.css";

export const metadata: Metadata = {
  title: "Playground",
  description:
    "A guided playground for the real Substrate API: chat with a live three-node Raft cluster, inspect assembled context, explore the knowledge graph, close the learning loop, and drive cluster operations.",
};

function LocalOnlyNotice() {
  return (
    <main className="page-main page-main-narrow" id="main">
      <p className="page-eyebrow">Playground</p>
      <h1 className="page-title">The playground runs on your machine.</h1>
      <p className="page-intro">
        It drives a real three-node Raft cluster with gRPC servers and SQLite
        logs, so the hosted site cannot run it. Clone the repo and start the
        cluster locally.
      </p>
      <div className="page-meta">
        <span className="meta-pill">
          <span className="dot" aria-hidden="true" />
          local only
        </span>
        <span className="meta-pill">3-node Raft cluster</span>
        <span className="meta-pill">Bun</span>
      </div>

      <section className="demo-start" aria-labelledby="playground-local-title">
        <div className="demo-start-head">
          <span className="feature-label">Run locally</span>
          <h2 className="demo-start-title" id="playground-local-title">
            Start the cluster and playground
          </h2>
        </div>
        <ol className="demo-start-steps">
          <li>
            <span className="demo-start-num">01</span>
            <p>
              Clone the repository:{" "}
              <code>git clone https://github.com/dev-malay/substrate.git</code>
            </p>
          </li>
          <li>
            <span className="demo-start-num">02</span>
            <p>
              Move in and install dependencies:{" "}
              <code>cd substrate</code> then <code>bun install</code>.
            </p>
          </li>
          <li>
            <span className="demo-start-num">03</span>
            <p>
              Start the three-node cluster and web app:{" "}
              <code>bun run playground</code>
            </p>
          </li>
        </ol>
        <p className="demo-start-note">
          Then open <code>http://localhost:3100/playground</code>. The command
          starts the real API cluster on ports 3200 to 3202 and the playground
          runner on port 3199. Bun 1.3 or newer is required.
        </p>
      </section>

      <div className="page-ctas">
        <a
          className="btn btn-primary"
          href="https://github.com/dev-malay/substrate"
          target="_blank"
          rel="noreferrer"
        >
          Open GitHub repo
        </a>
        <Link className="text-link" href="/core">
          Explore core features
        </Link>
      </div>
    </main>
  );
}

export default function PlaygroundPage() {
  if (process.env.VERCEL === "1") {
    return <LocalOnlyNotice />;
  }
  return <PlaygroundApp />;
}
