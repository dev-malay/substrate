import Link from "next/link";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Brand />
        <nav className="header-nav" aria-label="Main navigation">
          <Link href="/core">Core</Link>
          <Link href="/demo">Demo</Link>
        </nav>
        <div className="header-actions">
          <ThemeToggle />
          <Link className="link-ghost header-ghost" href="/core#api">
            API
          </Link>
          <Link className="link-solid" href="/demo">
            Start demo
          </Link>
        </div>
      </div>
    </header>
  );
}
