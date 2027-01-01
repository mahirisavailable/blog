import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Code2, Github, Globe } from "lucide-react";
import { getSiteSettings } from "@/lib/data/queries";

export const metadata: Metadata = {
  title: "About",
  description: "About Mahir Ahmed and this Bangla mathematics & technical journal.",
};

export const revalidate = 60;

export default async function AboutPage() {
  const settings = await getSiteSettings();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="section-eyebrow">{"/* About */"}</div>

      <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
        {settings.author_name}
      </h1>
      <p className="mt-3 text-base text-[var(--text-secondary)]">
        {settings.author_tagline}
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="space-y-5 font-[family-name:var(--font-bengali)] text-base leading-[1.85] text-[var(--text-secondary)] lg:col-span-8">
          {settings.author_bio ? (
            <p className="whitespace-pre-wrap">{settings.author_bio}</p>
          ) : (
            <>
              <p>
                Welcome to my independent digital journal. I am studying Computer
                Science and Engineering at Bangladesh University of Engineering and
                Technology (BUET), splitting my time between competitive programming,
                mathematical exploration, and building software from scratch.
              </p>
              <p>
                Most of the articles published here are written in Bangla — because
                working through an idea in your own language forces clarity. You will
                find notes on combinatorics, number theory, algorithms, complexity,
                and whatever curiosity-driven rabbit hole I happen to explore next.
              </p>
              <p>
                Every mathematical article is authored directly in LaTeX on Overleaf,
                synchronized with GitHub, validated and converted into KaTeX-rendered
                web pages automatically, and compiled into downloadable PDF editions.
              </p>
            </>
          )}
        </div>

        <aside className="lg:col-span-4">
          <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="px-5 py-3.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Snapshot
            </div>
            <div className="px-5 py-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                University
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                Bangladesh University of Engineering & Technology (BUET)
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Department
              </p>
              <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                Computer Science & Engineering (CSE)
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Expertise
              </p>
              <p className="mt-1 text-sm text-[var(--text-primary)]">
                Secreteray of Academics, Notre Dame Math Club, 2024-25
              </p>
              <p className="mt-1 text-sm text-[var(--text-primary)]">
                Regional Winner, Bangladesh Mathematical Olympiad (BDMO), 2024
              </p>
            </div>
            <div className="space-y-2 px-5 py-4">
              <a
                href={settings.portfolio_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <span className="inline-flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5" />
                  Portfolio
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href={settings.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <span className="inline-flex items-center gap-2">
                  <Github className="h-3.5 w-3.5" />
                  GitHub
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </aside>
      </div>

      <section className="mt-14 grid gap-4 sm:grid-cols-2">
        <Link
          href="/blogs"
          className="group flex items-start gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--accent-border)]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--accent)]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
              Read the Archive
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Browse every published essay, theorem proof, and algorithmic breakdown.
            </p>
          </div>
        </Link>

        <Link
          href="/categories"
          className="group flex items-start gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--accent-border)]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--accent)]">
            <Code2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
              Explore by Topic
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Mathematics, Competitive Programming, Computer Science, and more.
            </p>
          </div>
        </Link>
      </section>
    </div>
  );
}
