"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  cardClass,
  dangerButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import {
  disconnectEmailAccount,
  listEmailAccounts,
  startEmailOAuth,
  syncEmailAccount,
  type EmailAccount,
  type EmailAccountsResponse,
} from "@/lib/crm";
import { formatDate } from "@/lib/format";

const providerLabels: Record<string, string> = {
  gmail: "Gmail",
  microsoft: "Outlook / Microsoft 365",
};

function IntegrationsContent() {
  const params = useSearchParams();
  const [state, setState] = useState<EmailAccountsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string>("");

  const refresh = useCallback(async () => {
    try {
      const res = await listEmailAccounts();
      setState(res);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load integrations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listEmailAccounts()
      .then((res) => {
        if (active) {
          setState(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load integrations");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const connected = params.get("connected");
  const oauthError = params.get("error");

  async function connect(provider: string) {
    setBusy(provider);
    setError("");
    try {
      const authUrl = await startEmailOAuth(provider);
      window.location.assign(authUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start OAuth");
      setBusy("");
    }
  }

  async function handleDisconnect(account: EmailAccount) {
    setBusy(account.id);
    try {
      await disconnectEmailAccount(account.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect");
    } finally {
      setBusy("");
    }
  }

  async function handleSync(account: EmailAccount) {
    setBusy(account.id);
    try {
      await syncEmailAccount(account.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync");
    } finally {
      setBusy("");
    }
  }

  const accounts = state?.data ?? [];
  const providers = state?.providers ?? { gmail: false, microsoft: false };
  const encryptionReady = state?.encryption_ready ?? false;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Email integrations</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Connect a mailbox to sync messages into your CRM timelines.
        </p>
      </div>

      {connected ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Connected {providerLabels[connected] ?? connected}. Run a sync to import messages.
        </p>
      ) : null}
      {oauthError ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          Connection failed: {oauthError}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {!encryptionReady && !loading ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:bg-amber-950 dark:text-amber-300">
          Set EMAIL_TOKEN_KEY on the API to enable mailbox connections.
        </p>
      ) : null}

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">Connect a mailbox</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {(["gmail", "microsoft"] as const).map((provider) => (
            <button
              key={provider}
              type="button"
              className={secondaryButtonClass}
              disabled={!providers[provider] || !encryptionReady || busy === provider}
              onClick={() => connect(provider)}
            >
              {busy === provider ? "Connecting..." : `Connect ${providerLabels[provider]}`}
              {!providers[provider] ? " (not configured)" : ""}
            </button>
          ))}
        </div>
      </section>

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">Connected accounts</h2>
        <div className="mt-3 space-y-2">
          {accounts.map((account) => (
            <div
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
            >
              <div>
                <p className="font-medium">
                  {account.email}{" "}
                  <span className="text-xs font-normal text-zinc-500">
                    · {providerLabels[account.provider] ?? account.provider}
                  </span>
                </p>
                <p className="text-xs text-zinc-500">
                  {account.status === "error" ? "Error: " : "Last synced: "}
                  {account.status === "error"
                    ? account.last_error ?? "unknown"
                    : account.last_synced_at
                      ? formatDate(account.last_synced_at)
                      : "never"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="text-sm font-medium hover:underline"
                  disabled={busy === account.id}
                  onClick={() => handleSync(account)}
                >
                  {busy === account.id ? "Syncing..." : "Sync now"}
                </button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  disabled={busy === account.id}
                  onClick={() => handleDisconnect(account)}
                >
                  Disconnect
                </button>
              </div>
            </div>
          ))}
          {!loading && accounts.length === 0 ? (
            <p className="text-sm text-zinc-500">No mailboxes connected yet.</p>
          ) : null}
        </div>
      </section>

      <p className="text-xs text-zinc-500">
        Messages are fetched read-only and matched to contacts by email address. OAuth
        tokens are encrypted at rest with AES-256-GCM.
      </p>
    </div>
  );
}

export default function IntegrationsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Loading...</p>}>
      <IntegrationsContent />
    </Suspense>
  );
}
