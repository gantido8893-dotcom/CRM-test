"use client";

import Link from "next/link";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { PreferencesMenu, usePreferences } from "@/components/preferences";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { MessageKey } from "@/lib/i18n";

type SavedAccount = {
  email: string;
  name?: string;
  lastUsedAt: number;
};

const ACCOUNTS_KEY = "crm:saved-accounts";
const REMEMBER_KEY = "crm:remember-me";

function loadAccounts(): SavedAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedAccount[];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveAccount(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const existing = loadAccounts().filter((a) => a.email !== normalized);
  const next: SavedAccount[] = [
    { email: normalized, lastUsedAt: Date.now() },
    ...existing,
  ].slice(0, 6);
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
}

function removeAccount(email: string) {
  const next = loadAccounts().filter((a) => a.email !== email);
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
}

function mailUrl(email: string): { label: MessageKey; url: string } {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return { label: "login.openGmail", url: "https://mail.google.com/" };
  }
  if (
    domain === "outlook.com" ||
    domain === "hotmail.com" ||
    domain === "live.com" ||
    domain === "office365.com"
  ) {
    return { label: "login.openOutlook", url: "https://outlook.office.com/mail/" };
  }
  if (domain === "yahoo.com") {
    return { label: "login.openYahoo", url: "https://mail.yahoo.com/" };
  }
  if (domain === "icloud.com" || domain === "me.com" || domain === "mac.com") {
    return { label: "login.openIcloud", url: "https://www.icloud.com/mail/" };
  }
  return { label: "login.openEmail", url: `mailto:${email}` };
}

export default function LoginPage() {
  const router = useRouter();
  const { t } = usePreferences();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [authLinkError, setAuthLinkError] = useState(false);
  const [remember, setRemember] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.localStorage.getItem(REMEMBER_KEY) !== "0";
  });
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => loadAccounts());
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);

  useEffect(() => {
    window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
  }, [remember]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shouldReset = params.get("reset") === "1";
    const hasAuthError = params.get("error") === "auth";
    const startForgot = params.get("forgot") === "1";
    if (!shouldReset && !hasAuthError && !startForgot) return;
    queueMicrotask(() => {
      if (shouldReset) setResetSuccess(true);
      if (hasAuthError) setAuthLinkError(true);
      if (startForgot) setMode("reset");
    });
  }, []);

  const mailAction = useMemo(
    () => (verificationEmail ? mailUrl(verificationEmail) : null),
    [verificationEmail],
  );

  async function handleGoogle() {
    setLoading(true);
    setError(null);
    setMessage(null);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (authError) {
      setError(authError.message);
      setLoading(false);
    }
  }

  async function handleEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    setVerificationEmail(null);
    const supabase = createClient();

    if (mode === "reset") {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (authError) {
        setError(authError.message);
      } else {
        setVerificationEmail(email);
        setMessage(t("login.resetSent"));
      }
    } else if (mode === "signup") {
      const { error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (authError) {
        setError(authError.message);
      } else {
        saveAccount(email);
        setAccounts(loadAccounts());
        setVerificationEmail(email);
        setMessage(t("login.checkInbox"));
      }
    } else {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) {
        setError(authError.message);
      } else {
        if (remember) saveAccount(email);
        else removeAccount(email);
        window.sessionStorage.setItem("crm:active", "1");
        router.push("/dashboard");
        router.refresh();
      }
    }

    setLoading(false);
  }

  function pickAccount(account: SavedAccount) {
    setEmail(account.email);
    setError(null);
    setMessage(null);
    setMode("signin");
  }

  function forgetAccount(account: SavedAccount) {
    removeAccount(account.email);
    setAccounts(loadAccounts());
  }

  return (
    <main className="relative flex min-h-screen bg-[var(--surface-subtle)] text-[var(--foreground)]">
      <div className="absolute right-6 top-4">
        <PreferencesMenu />
      </div>
      <div className="flex w-full flex-col items-center justify-center px-4 py-10">
        <Link href="/" className="mb-8 flex items-center gap-2.5">
          <BrandMark className="h-9 w-9" />
          <BrandWordmark className="text-base" />
        </Link>

        <div className="w-full max-w-[400px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-[var(--shadow-md)]">
          <h1 className="text-[22px] font-semibold tracking-tight">
            {mode === "reset"
              ? t("login.resetTitle")
              : mode === "signin"
                ? t("login.titleSignIn")
                : t("login.titleSignUp")}
          </h1>
          <p className="mt-2 text-[13px] text-[var(--muted)]">
            {mode === "reset"
              ? t("login.resetSubtitle")
              : mode === "signin"
                ? t("login.subtitleSignIn")
                : t("login.subtitleSignUp")}
          </p>

          {accounts.length > 0 && mode === "signin" ? (
            <div className="mt-6">
              <p className="mb-2 text-[12px] font-medium text-[var(--muted)]">{t("login.savedAccounts")}</p>
              <div className="space-y-2">
                {accounts.map((account) => (
                  <div
                    key={account.email}
                    className="group flex items-center gap-2 rounded-md border border-[var(--border)] px-3 py-2 hover:border-[var(--border-strong)]"
                  >
                    <button
                      type="button"
                      onClick={() => pickAccount(account)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[11px] font-semibold text-[var(--foreground-secondary)]">
                        {account.email.charAt(0).toUpperCase()}
                      </div>
                      <span className="truncate text-[13px] text-[var(--foreground)]">{account.email}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => forgetAccount(account)}
                      className="rounded px-1.5 py-1 text-[11px] text-[var(--placeholder)] opacity-0 hover:bg-[var(--surface-muted)] hover:text-[var(--muted)] group-hover:opacity-100"
                      aria-label={`${t("login.remove")} ${account.email}`}
                    >
                      {t("login.remove")}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {mode !== "reset" ? (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[13px] font-medium text-[var(--foreground)] transition hover:border-[var(--border-hover)] hover:bg-[var(--surface-subtle)] disabled:opacity-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC5E" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                {t("login.google")}
              </button>

              <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-[var(--placeholder)]">
                <span className="h-px flex-1 bg-[var(--border)]" />
                {t("common.or")}
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>
            </>
          ) : null}

          <form onSubmit={handleEmail} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-[12px] font-medium text-[var(--foreground-secondary)]">
                {t("login.email")}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[13px] text-[var(--foreground)] outline-none transition placeholder:text-[var(--placeholder)] focus:border-[var(--border-hover)]"
              />
            </div>
            {mode !== "reset" ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="password" className="block text-[12px] font-medium text-[var(--foreground-secondary)]">
                    {t("login.password")}
                  </label>
                  {mode === "signin" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("reset");
                        setError(null);
                        setMessage(null);
                        setVerificationEmail(null);
                        setResetSuccess(false);
                        setAuthLinkError(false);
                      }}
                      className="text-[12px] font-medium text-[var(--foreground)] hover:underline"
                    >
                      {t("login.forgot")}
                    </button>
                  ) : (
                    <span className="text-[12px] text-[var(--muted)]">{t("login.minChars")}</span>
                  )}
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={t("login.passwordPlaceholder")}
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[13px] text-[var(--foreground)] outline-none transition placeholder:text-[var(--placeholder)] focus:border-[var(--border-hover)]"
                />
              </div>
            ) : null}

            {mode === "signin" ? (
              <label className="flex items-center gap-2 text-[13px] text-[var(--muted)]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                />
                {t("login.remember")}
              </label>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[var(--accent)] px-4 py-2.5 text-[13px] font-medium text-[var(--accent-foreground)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {loading
                ? t("login.pleaseWait")
                : mode === "reset"
                  ? t("login.resetSend")
                  : mode === "signin"
                    ? t("login.continue")
                    : t("login.createAccount")}
            </button>
          </form>

          {(error || authLinkError) ? (
            <div className="mt-4 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[13px] text-[var(--danger)]">
              {error ?? t("login.authError")}
            </div>
          ) : null}

          {(message || resetSuccess) ? (
            <div className="mt-4 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-3 text-[13px] text-[var(--success)]">
              <p>{message ?? t("login.resetUpdated")}</p>
              {mailAction ? (
                <a
                  href={mailAction.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-medium text-[var(--foreground)] underline underline-offset-2"
                >
                  {t(mailAction.label)}
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M7 17 17 7M7 7h10v10" />
                  </svg>
                </a>
              ) : null}
            </div>
          ) : null}

          <p className="mt-6 text-center text-[13px] text-[var(--muted)]">
            {mode === "reset" ? (
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setMessage(null);
                  setVerificationEmail(null);
                  setResetSuccess(false);
                  setAuthLinkError(false);
                }}
                className="font-medium text-[var(--foreground)] hover:underline"
              >
                {t("login.resetBack")}
              </button>
            ) : mode === "signin" ? (
              <>
                {t("login.noAccount")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                    setMessage(null);
                    setVerificationEmail(null);
                    setResetSuccess(false);
                    setAuthLinkError(false);
                  }}
                  className="font-medium text-[var(--foreground)] hover:underline"
                >
                  {t("home.signup")}
                </button>
              </>
            ) : (
              <>
                {t("login.hasAccount")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                    setMessage(null);
                    setVerificationEmail(null);
                    setResetSuccess(false);
                    setAuthLinkError(false);
                  }}
                  className="font-medium text-[var(--foreground)] hover:underline"
                >
                  {t("home.login")}
                </button>
              </>
            )}
          </p>
        </div>

        <p className="mt-6 text-[12px] text-[var(--subtle)]">
          {t("login.terms")}
        </p>
      </div>
    </main>
  );
}
