"use client";

import Link from "next/link";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { PreferencesMenu, usePreferences } from "@/components/preferences";
import type { MessageKey } from "@/lib/i18n";

const features: { title: MessageKey; desc: MessageKey }[] = [
  { title: "home.f1Title", desc: "home.f1Desc" },
  { title: "home.f2Title", desc: "home.f2Desc" },
  { title: "home.f3Title", desc: "home.f3Desc" },
];

export default function Home() {
  const { t } = usePreferences();

  return (
    <main className="flex min-h-screen flex-col bg-[var(--surface-subtle)] text-[var(--foreground)]">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-6 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" />
          <BrandWordmark className="text-sm" />
        </div>
        <div className="flex items-center gap-3">
          <PreferencesMenu />
          <Link
            href="/login"
            className="rounded-md px-3 py-2 text-[13px] font-medium text-[var(--muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
          >
            {t("home.login")}
          </Link>
          <Link
            href="/login"
            className="rounded-md bg-[var(--accent)] px-3.5 py-2 text-[13px] font-medium text-[var(--accent-foreground)] transition hover:bg-[var(--accent-hover)]"
          >
            {t("home.signup")}
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[12px] font-medium text-[var(--muted)]">
            {t("home.badge")}
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            {t("home.headline1")}
            <span className="block text-[var(--muted)]">{t("home.headline2")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[16px] leading-7 text-[var(--muted)]">
            {t("home.subtitle")}
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="rounded-md bg-[var(--accent)] px-5 py-2.5 text-[13px] font-medium text-[var(--accent-foreground)] transition hover:bg-[var(--accent-hover)]"
            >
              {t("home.getStarted")}
            </Link>
            <Link
              href="/dashboard"
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-[13px] font-medium text-[var(--foreground)] transition hover:border-[var(--border-hover)] hover:bg-[var(--surface-subtle)]"
            >
              {t("home.openDashboard")}
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-4 md:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 transition-all duration-150 hover:-translate-y-[2px] hover:border-[var(--border-hover)] hover:shadow-[var(--shadow-md)]"
            >
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--foreground-secondary)] transition group-hover:border-[var(--border-strong)] group-hover:bg-[var(--surface)]">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M5 12h14M12 5v14" />
                </svg>
              </div>
              <h2 className="text-[14px] font-medium text-[var(--foreground)]">{t(f.title)}</h2>
              <p className="mt-2 text-[13px] leading-6 text-[var(--muted)]">{t(f.desc)}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[14px] font-medium text-[var(--foreground)]">{t("home.builtTitle")}</p>
              <p className="mt-1 text-[13px] text-[var(--muted)]">{t("home.builtDesc")}</p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--foreground)] transition hover:text-[var(--foreground)]"
            >
              {t("home.startNow")}
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
