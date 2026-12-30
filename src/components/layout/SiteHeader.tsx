"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils/format";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/blogs", label: "Articles" },
  { href: "/categories", label: "Categories" },
  { href: "/about", label: "About" },
];

export function SiteHeader({ wordmark }: { wordmark: string }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setScrollProgress(total <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / total)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group inline-flex items-center gap-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
          <span className="h-2 w-2 rounded-full bg-[var(--accent)] transition-transform duration-200 group-hover:scale-125" aria-hidden="true" />
          <span>{wordmark}</span>
          <span className="hidden text-[var(--text-muted)] sm:inline">/ notes</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link key={link.href} href={link.href} className={cn("relative py-1 text-sm font-medium transition-colors", active ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]")}>
                {link.label}
                {active ? <span className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[var(--accent)]" /> : null}
              </Link>
            );
          })}
          <div className="h-5 w-px bg-[var(--border)]" aria-hidden="true" />
          <Link href="/search" aria-label="Search articles" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]">
            <Search className="h-4 w-4" />
          </Link>
          <ThemeToggle />
        </nav>

        <div className="flex items-center gap-2.5 md:hidden">
          <Link href="/search" aria-label="Search articles" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]">
            <Search className="h-4 w-4" />
          </Link>
          <ThemeToggle />
          <button type="button" onClick={() => setMenuOpen((prev) => !prev)} aria-expanded={menuOpen} aria-label={menuOpen ? "Close menu" : "Open menu"} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]">
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav aria-label="Mobile navigation" className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition-colors", isActive(link.href) ? "bg-[var(--accent-soft)] text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]")}>
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      ) : null}

      <div className="h-[1.5px] w-full bg-transparent" aria-hidden="true">
        <div className="h-full origin-left bg-[var(--accent)] transition-transform duration-100" style={{ transform: `scaleX(${scrollProgress})` }} />
      </div>
    </header>
  );
}
