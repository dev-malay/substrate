import Link from "next/link";
import { BrandMark } from "./brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <div className="footer-brand">
            <BrandMark size={18} />
            <span className="footer-brand-name">Substrate</span>
          </div>
          <p className="footer-desc">
            Memory infrastructure for AI agents: durable sessions, budgeted
            context, and recall that learns.
          </p>
        </div>
        <div>
          <p className="footer-col-title">Product</p>
          <ul className="footer-links">
            <li>
              <Link href="/core">Capability map</Link>
            </li>
            <li>
              <Link href="/demo">Guided demo</Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="footer-col-title">Resources</p>
          <ul className="footer-links">
            <li>
              <Link href="/demo#before-you-start">Getting started</Link>
            </li>
            <li>
              <Link href="/core#architecture">Architecture</Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Substrate</span>
        <span className="center">Every outcome makes the next answer better.</span>
      </div>
    </footer>
  );
}
