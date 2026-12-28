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
import { usePreferences } from "@/components/preferences";

const providerLabels: Record<string, string> = {
  gmail: "Gmail",
  microsoft: "Outlook / Microsoft 365",
};

function IntegrationsContent() {
  const { t } = usePreferences();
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
      setError(err instanceof Error ? err.message : t("integrations.loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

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
          setError(err instanceof Error ? err.message : t("integrations.loadError"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const connected = params.get("connected");
  const oauthError = params.get("error");

  async function connect(provider: string) {
    setBusy(provider);
    setError("");
    try {
      const authUrl = await startEmailOAuth(provider);
      window.location.assign(authUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("integrations.oauthError"));
      setBusy("");
    }
  }

  async function handleDisconnect(account: EmailAccount) {
    setBusy(account.id);
    try {
      await disconnectEmailAccount(account.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("integrations.disconnectError"));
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
      setError(err instanceof Error ? err.message : t("integrations.syncError"));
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
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("integrations.title")}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t("integrations.subtitle")}
        </p>
      </div>

      {connected ? (
        <p className="rounded-lg border border-[var(--success-border-strong)] bg-[var(--success-bg-strong)] px-3 py-2 text-sm text-[var(--success)]">
          {t("integrations.connected", { provider: providerLabels[connected] ?? connected })}
        </p>
      ) : null}
      {oauthError ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)] ">
          {t("integrations.failed", { error: oauthError })}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)] ">
          {error}
        </p>
      ) : null}
      {!encryptionReady && !loading ? (
        <p className="rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-2 text-sm text-[var(--warning-text)]">
          {t("integrations.keyMissing")}
        </p>
      ) : null}

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">{t("integrations.connectBox")}</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {(["gmail", "microsoft"] as const).map((provider) => (
            <button
              key={provider}
              type="button"
              className={secondaryButtonClass}
              disabled={!providers[provider] || !encryptionReady || busy === provider}
              onClick={() => connect(provider)}
            >
              {busy === provider ? t("integrations.connecting") : t("integrations.connect", { provider: providerLabels[provider] })}
              {!providers[provider] ? t("integrations.notConfigured") : ""}
            </button>
          ))}
        </div>
      </section>

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">{t("integrations.connectedAccounts")}</h2>
        <div className="mt-3 space-y-2">
          {accounts.map((account) => (
            <div
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3"
            >
              <div>
                <p className="font-medium">
                  {account.email}{" "}
                  <span className="text-xs font-normal text-[var(--muted)]">
                    {t("integrations.via")} {providerLabels[account.provider] ?? account.provider}
                  </span>
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {account.status === "error" ? t("integrations.errorPrefix") : t("integrations.lastSynced")}
                  {account.status === "error"
                    ? account.last_error ?? t("integrations.unknown")
                    : account.last_synced_at
                      ? formatDate(account.last_synced_at)
                      : t("integrations.never")}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="text-[13px] font-medium text-[var(--muted)] transition hover:text-[var(--foreground)]"
                  disabled={busy === account.id}
                  onClick={() => handleSync(account)}
                >
                  {busy === account.id ? t("integrations.syncing") : t("integrations.syncNow")}
                </button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  disabled={busy === account.id}
                  onClick={() => handleDisconnect(account)}
                >{t("integrations.disconnect")}</button>
              </div>
            </div>
          ))}
          {!loading && accounts.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">{t("integrations.noMailboxes")}</p>
          ) : null}
        </div>
      </section>

      <p className="text-xs text-[var(--muted)]">
        {t("integrations.note")}
      </p>
    </div>
  );
}

export default function IntegrationsPage() {
  const { t } = usePreferences();
  return (
    <Suspense fallback={<p className="text-sm text-[var(--muted)]">{t("common.loading")}</p>}>
      <IntegrationsContent />
    </Suspense>
  );
}
