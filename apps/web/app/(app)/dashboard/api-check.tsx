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
    <div className="rounded-xl border border-[#eaeaea] bg-white p-5">
      <p className="text-[13px] font-medium text-[#171717]">Connection check</p>
      <p className="mt-1 text-sm text-[#666]">Verify the web app can call the API with your session.</p>
      <button
        type="button"
        onClick={check}
        disabled={loading}
        className={`${primaryButtonClass} mt-4`}
      >
        {loading ? "Calling API..." : "Verify API token"}
      </button>
      {result ? (
        <pre className="mt-4 max-h-48 overflow-auto rounded-md border border-[#eaeaea] bg-[#fafafa] p-3 text-[11px] text-[#444]">
          {result}
        </pre>
      ) : null}
    </div>
  );
}
