"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { primaryButtonClass } from "@/components/ui";
import { usePreferences } from "@/components/preferences";

export default function ApiCheck() {
  const { t } = usePreferences();
  const [result, setResult] = useState<string>("");
  const [loading, setLoading] = useState(false);

  async function check() {
    setLoading(true);
    try {
      const data = await apiFetch<{ user: unknown }>("/auth/me");
      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setResult(error instanceof Error ? error.message : t("api.failed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <p className="text-[13px] font-medium text-[var(--foreground)]">{t("api.title")}</p>
      <p className="mt-1 text-sm text-[var(--muted)]">{t("api.subtitle")}</p>
      <button
        type="button"
        onClick={check}
        disabled={loading}
        className={`${primaryButtonClass} mt-4`}
      >
        {loading ? t("api.calling") : t("api.verify")}
      </button>
      {result ? (
        <pre className="mt-4 max-h-48 overflow-auto rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-[11px] text-[var(--foreground-secondary)]">
          {result}
        </pre>
      ) : null}
    </div>
  );
}
