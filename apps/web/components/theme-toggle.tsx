"use client";

import { MoonIcon, SunIcon } from "./icons";

const STORAGE_KEY = "substrate_theme";

export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const current = root.dataset.theme === "light" ? "light" : "dark";
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* Storage can be unavailable in private or sandboxed contexts. */
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="icon-btn theme-toggle"
      aria-label="Toggle theme"
      title="Toggle theme"
    >
      <SunIcon className="theme-icon theme-icon-sun" />
      <MoonIcon className="theme-icon theme-icon-moon" />
    </button>
  );
}
