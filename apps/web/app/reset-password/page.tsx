"use client";

import Link from "next/link";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { PreferencesMenu, usePreferences } from "@/components/preferences";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { t } = usePreferences();
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active) setAuthorized(Boolean(data.user));
      })
      .catch(() => {
        if (active) setAuthorized(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) {
      setError(t("reset.mismatch"));
      return;
    }
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setLoading(false);
      return;
    }
    await supabase.auth.signOut();
    router.replace("/login?reset=1");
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
          {checking ? (
            <p className="text-[13px] text-[var(--muted)]">{t("common.loading")}</p>
          ) : !authorized ? (
            <>
              <h1 className="text-[22px] font-semibold tracking-tight">{t("reset.invalid")}</h1>
              <p className="mt-2 text-[13px] text-[var(--muted)]">{t("reset.invalidDesc")}</p>
              <Link
                href="/login?forgot=1"
                className="mt-6 inline-flex w-full items-center justify-center rounded-md bg-[var(--accent)] px-4 py-2.5 text-[13px] font-medium text-[var(--accent-foreground)] transition hover:bg-[var(--accent-hover)]"
              >
                {t("reset.requestNew")}
              </Link>
              <p className="mt-4 text-center text-[13px] text-[var(--muted)]">
                <Link href="/login" className="font-medium text-[var(--foreground)] hover:underline">
                  {t("reset.backToLogin")}
                </Link>
              </p>
            </>
          ) : (
            <>
              <h1 className="text-[22px] font-semibold tracking-tight">{t("reset.title")}</h1>
              <p className="mt-2 text-[13px] text-[var(--muted)]">{t("reset.subtitle")}</p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="new-password" className="mb-1.5 block text-[12px] font-medium text-[var(--foreground-secondary)]">
                    {t("reset.newPassword")}
                  </label>
                  <input
                    id="new-password"
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={t("login.passwordPlaceholder")}
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[13px] text-[var(--foreground)] outline-none transition placeholder:text-[var(--placeholder)] focus:border-[var(--border-hover)]"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="confirm-password" className="block text-[12px] font-medium text-[var(--foreground-secondary)]">
                      {t("reset.confirmPassword")}
                    </label>
                    <span className="text-[12px] text-[var(--muted)]">{t("login.minChars")}</span>
                  </div>
                  <input
                    id="confirm-password"
                    name="confirm"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    placeholder={t("login.passwordPlaceholder")}
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[13px] text-[var(--foreground)] outline-none transition placeholder:text-[var(--placeholder)] focus:border-[var(--border-hover)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-md bg-[var(--accent)] px-4 py-2.5 text-[13px] font-medium text-[var(--accent-foreground)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {loading ? t("reset.updating") : t("reset.update")}
                </button>
              </form>

              {error ? (
                <div className="mt-4 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[13px] text-[var(--danger)]">
                  {error}
                </div>
              ) : null}

              <p className="mt-6 text-center text-[13px] text-[var(--muted)]">
                <Link href="/login" className="font-medium text-[var(--foreground)] hover:underline">
                  {t("reset.backToLogin")}
                </Link>
              </p>
            </>
          )}
        </div>

        <p className="mt-6 text-[12px] text-[var(--subtle)]">
          {t("login.terms")}
        </p>
      </div>
    </main>
  );
}
