"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  locales,
  translate,
  type Locale,
  type MessageKey,
} from "@/lib/i18n";

export type Theme = "light" | "dark";

export const THEME_KEY = "crm:theme";
export const LOCALE_KEY = "crm:locale";

type PreferencesValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const PreferencesContext = createContext<PreferencesValue | null>(null);

function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

function isLocale(value: string | null): value is Locale {
  return value === "en" || value === "es" || value === "tl";
}

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  function onStorage(event: StorageEvent) {
    if (event.key === THEME_KEY || event.key === LOCALE_KEY) {
      if (isTheme(event.newValue)) document.documentElement.dataset.theme = event.newValue;
      if (isLocale(event.newValue)) document.documentElement.lang = event.newValue;
      emit();
    }
  }
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getThemeSnapshot(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function getServerTheme(): Theme {
  return "light";
}

function getLocaleSnapshot(): Locale {
  const lang = document.documentElement.lang;
  return isLocale(lang) ? lang : "en";
}

function getServerLocale(): Locale {
  return "en";
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribe, getThemeSnapshot, getServerTheme);
  const locale = useSyncExternalStore(subscribe, getLocaleSnapshot, getServerLocale);

  const setTheme = useCallback((next: Theme) => {
    window.localStorage.setItem(THEME_KEY, next);
    document.documentElement.dataset.theme = next;
    emit();
  }, []);

  const setLocale = useCallback((next: Locale) => {
    window.localStorage.setItem(LOCALE_KEY, next);
    document.documentElement.lang = next;
    emit();
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale],
  );

  return (
    <PreferencesContext.Provider value={{ theme, setTheme, locale, setLocale, t }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("usePreferences must be used within PreferencesProvider");
  return value;
}

export function PreferencesMenu() {
  const { theme, setTheme, locale, setLocale, t } = usePreferences();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t("pref.title")}
        title={t("pref.title")}
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[13px] font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          {theme === "dark" ? (
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </>
          )}
        </svg>
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
        </svg>
      </button>

      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-56 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-lg)]">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--subtle)]">
            {t("pref.theme")}
          </p>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-[var(--surface-muted)] p-1">
            {(["light", "dark"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                className={`rounded px-2 py-1.5 text-[12px] font-medium transition ${
                  theme === value
                    ? "bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-sm)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {value === "light" ? t("pref.light") : t("pref.dark")}
              </button>
            ))}
          </div>
          <p className="mb-2 mt-4 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--subtle)]">
            {t("pref.language")}
          </p>
          <div className="space-y-0.5">
            {locales.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { setLocale(item.id); setOpen(false); }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[13px] transition ${
                  locale === item.id
                    ? "bg-[var(--surface-muted)] font-medium text-[var(--foreground)]"
                    : "text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <span>{item.label}</span>
                {locale === item.id ? (
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m5 12 5 5L19 7" />
                  </svg>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
