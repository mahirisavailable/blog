"use client";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [isLight, setIsLight] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); setIsLight(document.documentElement.classList.contains("light")); }, []);
  const toggle = () => {
    const nextLight = !isLight;
    setIsLight(nextLight);
    document.documentElement.classList.toggle("light", nextLight);
    try { localStorage.setItem("blog-theme", nextLight ? "light" : "dark"); } catch {}
  };
  return (
    <button type="button" onClick={toggle} aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"} title={isLight ? "Switch to dark theme" : "Switch to light theme"} className="relative inline-flex h-8 w-[58px] shrink-0 items-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-1 transition-colors hover:border-[var(--accent)]">
      <span className={`flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-on-fill)] shadow-sm transition-transform duration-200 ${mounted && isLight ? "translate-x-[26px]" : "translate-x-0"}`}>
        {mounted && isLight ? <Sun className="h-3.5 w-3.5" strokeWidth={2.2} /> : <Moon className="h-3.5 w-3.5" strokeWidth={2.2} />}
      </span>
    </button>
  );
}
