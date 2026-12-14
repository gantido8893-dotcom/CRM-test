"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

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

function mailUrl(email: string): { label: string; url: string } {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return { label: "Open Gmail", url: "https://mail.google.com/" };
  }
  if (
    domain === "outlook.com" ||
    domain === "hotmail.com" ||
    domain === "live.com" ||
    domain === "office365.com"
  ) {
    return { label: "Open Outlook", url: "https://outlook.office.com/mail/" };
  }
  if (domain === "yahoo.com") {
    return { label: "Open Yahoo Mail", url: "https://mail.yahoo.com/" };
  }
  if (domain === "icloud.com" || domain === "me.com" || domain === "mac.com") {
    return { label: "Open iCloud Mail", url: "https://www.icloud.com/mail/" };
  }
  return { label: "Open email", url: `mailto:${email}` };
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.localStorage.getItem(REMEMBER_KEY) !== "0";
  });
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => loadAccounts());
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);

  useEffect(() => {
    window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
  }, [remember]);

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

    if (mode === "signup") {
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
        setMessage("Check your inbox to confirm your email.");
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
    <main className="flex min-h-screen bg-[#fafafa] text-[#171717]">
      <div className="flex w-full flex-col items-center justify-center px-4 py-10">
        <Link href="/" className="mb-8 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-black text-base font-semibold text-white">
            C
          </div>
          <span className="text-base font-semibold tracking-tight">CRM</span>
        </Link>

        <div className="w-full max-w-[400px] rounded-xl border border-[#eaeaea] bg-white p-8 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
          <h1 className="text-[22px] font-semibold tracking-tight">
            {mode === "signin" ? "Log in to CRM" : "Create your account"}
          </h1>
          <p className="mt-2 text-[13px] text-[#666]">
            {mode === "signin"
              ? "Welcome back. Sign in to continue."
              : "Start managing your contacts and deals."}
          </p>

          {accounts.length > 0 && mode === "signin" ? (
            <div className="mt-6">
              <p className="mb-2 text-[12px] font-medium text-[#666]">Accounts on this device</p>
              <div className="space-y-2">
                {accounts.map((account) => (
                  <div
                    key={account.email}
                    className="group flex items-center gap-2 rounded-md border border-[#eaeaea] px-3 py-2 hover:border-[#d4d4d4]"
                  >
                    <button
                      type="button"
                      onClick={() => pickAccount(account)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f5f5f5] text-[11px] font-semibold text-[#444]">
                        {account.email.charAt(0).toUpperCase()}
                      </div>
                      <span className="truncate text-[13px] text-[#171717]">{account.email}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => forgetAccount(account)}
                      className="rounded px-1.5 py-1 text-[11px] text-[#999] opacity-0 hover:bg-[#f5f5f5] hover:text-[#666] group-hover:opacity-100"
                      aria-label={`Remove ${account.email}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-md border border-[#eaeaea] bg-white px-4 py-2.5 text-[13px] font-medium text-[#171717] transition hover:border-[#999] hover:bg-[#fafafa] disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC5E" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-[#999]">
            <span className="h-px flex-1 bg-[#eaeaea]" />
            or
            <span className="h-px flex-1 bg-[#eaeaea]" />
          </div>

          <form onSubmit={handleEmail} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-[12px] font-medium text-[#444]">
                Email address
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
                className="w-full rounded-md border border-[#eaeaea] bg-white px-3 py-2.5 text-[13px] text-[#171717] outline-none transition placeholder:text-[#999] focus:border-[#999]"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="block text-[12px] font-medium text-[#444]">
                  Password
                </label>
                {mode === "signin" ? (
                  <span className="text-[12px] text-[#666]">Min. 6 characters</span>
                ) : null}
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
                placeholder="••••••••"
                className="w-full rounded-md border border-[#eaeaea] bg-white px-3 py-2.5 text-[13px] text-[#171717] outline-none transition placeholder:text-[#999] focus:border-[#999]"
              />
            </div>

            {mode === "signin" ? (
              <label className="flex items-center gap-2 text-[13px] text-[#666]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-[#d4d4d4] accent-[#171717]"
                />
                Remember this device
              </label>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#171717] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-black disabled:opacity-50"
            >
              {loading ? "Please wait..." : mode === "signin" ? "Continue" : "Create account"}
            </button>
          </form>

          {error ? (
            <div className="mt-4 rounded-md border border-[#fee] bg-[#fff5f5] px-3 py-2 text-[13px] text-[#c00]">
              {error}
            </div>
          ) : null}

          {message ? (
            <div className="mt-4 rounded-md border border-[#e6f4ea] bg-[#f6fbf7] px-3 py-3 text-[13px] text-[#1a7f45]">
              <p>{message}</p>
              {mailAction ? (
                <a
                  href={mailAction.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-medium text-[#171717] underline underline-offset-2"
                >
                  {mailAction.label}
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M7 17 17 7M7 7h10v10" />
                  </svg>
                </a>
              ) : null}
            </div>
          ) : null}

          <p className="mt-6 text-center text-[13px] text-[#666]">
            {mode === "signin" ? (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                    setMessage(null);
                    setVerificationEmail(null);
                  }}
                  className="font-medium text-[#171717] hover:underline"
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                    setMessage(null);
                    setVerificationEmail(null);
                  }}
                  className="font-medium text-[#171717] hover:underline"
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </div>

        <p className="mt-6 text-[12px] text-[#888]">
          By continuing, you agree to use this CRM responsibly.
        </p>
      </div>
    </main>
  );
}
