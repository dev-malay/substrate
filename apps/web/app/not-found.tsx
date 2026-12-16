import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Not found",
};

export default function NotFound() {
  return (
    <main className="page-main-narrow" id="main">
      <p className="page-eyebrow">404 — not found</p>
      <h1 className="page-title">This page is not in memory.</h1>
      <p className="page-intro">
        The address you followed does not exist. Nothing was deleted and no
        session was changed. Head back to the overview, browse every capability,
        or run the guided demo.
      </p>
      <div className="page-meta">
        <span className="meta-pill">
          <span className="dot" aria-hidden="true" />
          HTTP 404
        </span>
        <span className="meta-pill">no data changed</span>
      </div>
      <div className="page-ctas">
        <Link className="btn btn-primary" href="/">
          Back to home
        </Link>
        <Link className="btn btn-secondary" href="/core">
          Explore core
        </Link>
        <Link className="text-link" href="/demo">
          Run the demo
        </Link>
      </div>
    </main>
  );
}
