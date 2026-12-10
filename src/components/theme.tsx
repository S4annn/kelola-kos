"use client";
import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => { const o = new MutationObserver(cb); o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); return () => o.disconnect(); };
const isDark = () => document.documentElement.classList.contains("dark");

/** Dijalankan di <head> sebelum halaman tampil, supaya tidak berkedip terang ke gelap. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("jk-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export function ThemeToggle({ className = "", labels = { dark: "Mode gelap", light: "Mode terang" } }: { className?: string; labels?: { dark: string; light: string } }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const toggle = () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("jk-theme", next ? "dark" : "light"); } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#0c1613" : "#faf5ea");
  };
  const label = dark ? labels.light : labels.dark;
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label}
      className={`grid size-10 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-surface hover:text-ink ${className}`}>
      {dark ? (
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
      )}
    </button>
  );
}
