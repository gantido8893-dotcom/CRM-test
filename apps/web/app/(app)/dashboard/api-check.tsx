"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { primaryButtonClass } from "@/components/ui";

export default function ApiCheck() {
  const [result, setResult] = useState<string>("");
  const [loading, setLoading] = useState(false);

  async function check() {
    setLoading(true);
    try {
      const data = await apiFetch<{ user: unknown }>("/auth/me");
      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <button
        type="button"
        onClick={check}
        disabled={loading}
        className={primaryButtonClass}
      >
        {loading ? "Calling API..." : "Verify API token"}
      </button>
      {result ? (
        <pre className="mt-4 overflow-auto rounded-lg bg-zinc-100 p-3 text-xs dark:bg-zinc-900">
          {result}
        </pre>
      ) : null}
    </div>
  );
}
