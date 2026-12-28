"use client";

import Link from "next/link";
import { usePreferences } from "@/components/preferences";
import type { MessageKey } from "@/lib/i18n";
import ApiCheck from "./api-check";

const cards: {
  href: string;
  title: MessageKey;
  description: MessageKey;
  stat: MessageKey;
}[] = [
  {
    href: "/companies",
    title: "nav.companies",
    description: "dashboard.c1Desc",
    stat: "dashboard.accounts",
  },
  {
    href: "/contacts",
    title: "nav.contacts",
    description: "dashboard.c2Desc",
    stat: "dashboard.people",
  },
  {
    href: "/deals",
    title: "nav.deals",
    description: "dashboard.c3Desc",
    stat: "dashboard.pipeline",
  },
  {
    href: "/activities",
    title: "nav.activities",
    description: "dashboard.c4Desc",
    stat: "dashboard.tasks",
  },
];

export default function DashboardPage() {
  const { t } = usePreferences();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--subtle)]">{t("dashboard.overview")}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("dashboard.title")}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t("dashboard.subtitle")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all duration-150 hover:-translate-y-[1px] hover:border-[var(--border-hover)] hover:shadow-[var(--shadow-md)]"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-medium text-[var(--foreground)]">{t(card.title)}</p>
              <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] text-[var(--muted)] transition group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-foreground)]">
                {t(card.stat)}
              </span>
            </div>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{t(card.description)}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--foreground)]">
              {t("dashboard.open")}
              <svg className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-[var(--foreground)]">{t("dashboard.quickActions")}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{t("dashboard.quickSubtitle")}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { href: "/companies?new=1", title: "dashboard.addCompany", desc: "dashboard.addCompanyDesc" },
              { href: "/contacts?new=1", title: "dashboard.addContact", desc: "dashboard.addContactDesc" },
              { href: "/deals?new=1", title: "dashboard.createDeal", desc: "dashboard.createDealDesc" },
              { href: "/activities?new=1", title: "dashboard.logActivity", desc: "dashboard.logActivityDesc" },
            ].map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="group rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-4 transition hover:border-[var(--border-hover)] hover:bg-[var(--surface)]"
              >
                <p className="text-[13px] font-medium text-[var(--foreground)]">{t(a.title as MessageKey)}</p>
                <p className="mt-1 text-[12px] text-[var(--muted)]">{t(a.desc as MessageKey)}</p>
              </Link>
            ))}
          </div>
        </div>

        <ApiCheck />
      </div>
    </div>
  );
}
