import type { Metadata, Viewport } from "next";
import { SiteFooter } from "../components/site-footer";
import { SiteHeader } from "../components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Substrate — Agent Memory Infrastructure",
    template: "%s — Substrate",
  },
  description:
    "Substrate is a distributed memory and retrieval system for AI agents: durable sessions, budgeted context, learned recall, a shared knowledge graph, Raft consensus, and outcome-driven reweighting.",
  applicationName: "Substrate",
  keywords: [
    "AI agent memory",
    "retrieval",
    "context assembly",
    "Raft",
    "knowledge graph",
    "embeddings",
    "Substrate",
  ],
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#14120b" },
    { media: "(prefers-color-scheme: light)", color: "#f7f7f4" },
  ],
};

const themeScript = `(function(){try{var k="substrate_theme";var t=localStorage.getItem(k);if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@100;200;300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div className="oct-landing">
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <SiteHeader />
          {children}
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
