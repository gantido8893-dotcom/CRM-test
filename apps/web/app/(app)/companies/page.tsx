"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import {
  cardClass,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import {
  createCompany,
  deleteCompany,
  listCompanies,
  updateCompany,
  type Company,
  type CompanyInput,
} from "@/lib/crm";
import { formatDate } from "@/lib/format";
import { usePreferences } from "@/components/preferences";

type FormState = {
  name: string;
  domain: string;
  industry: string;
  size: string;
};

const emptyForm: FormState = { name: "", domain: "", industry: "", size: "" };

export default function CompaniesPage() {
  return (
    <Suspense>
      <CompaniesPageInner />
    </Suspense>
  );
}

function CompaniesPageInner() {
  const { t } = usePreferences();
  const [items, setItems] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1",
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    try {
      const data = await listCompanies(search);
      setItems(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("companies.loadError"));
    } finally {
      setLoading(false);
    }
  }, [search, t]);

  useEffect(() => {
    let active = true;
    listCompanies(search)
      .then((data) => {
        if (!active) return;
        setItems(data);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t("companies.loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, t]);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
  }

  function startEdit(item: Company) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      domain: item.domain ?? "",
      industry: item.industry ?? "",
      size: item.size ?? "",
    });
    setShowForm(true);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError(t("deals.nameRequired"));
      return;
    }
    const payload: CompanyInput = {
      name: form.name.trim(),
      domain: form.domain.trim() || null,
      industry: form.industry.trim() || null,
      size: form.size.trim() || null,
    };
    setSaving(true);
    try {
      if (editingId) {
        const current = items.find((item) => item.id === editingId);
        payload.owner_id = current?.owner_id ?? null;
        await updateCompany(editingId, payload);
      } else {
        await createCompany(payload);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("companies.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Company) {
    if (!window.confirm(t("companies.confirmDelete", { name: item.name }))) return;
    try {
      await deleteCompany(item.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("companies.deleteError"));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--subtle)]">{t("companies.eyebrow")}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("companies.title")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{loading ? t("common.loading") : t("companies.count", { count: items.length })}</p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>{t("companies.new")}</button>
      </div>

      {error ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)]">{error}</p>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--foreground)]">{editingId ? t("companies.edit") : t("companies.new")}</p>
              <p className="mt-1 text-[12px] text-[var(--muted)]">{t("companies.formSubtitle")}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="text-[13px] text-[var(--muted)] transition hover:text-[var(--foreground)]"
            >{t("common.close")}</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="company-name">{t("common.name")}</label>
              <input
                id="company-name"
                className={inputClass}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
                placeholder="Acme Inc."
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-domain">{t("companies.domain")}</label>
              <input
                id="company-domain"
                className={inputClass}
                value={form.domain}
                onChange={(event) => setForm({ ...form, domain: event.target.value })}
                placeholder="acme.com"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-industry">{t("companies.industry")}</label>
              <input
                id="company-industry"
                className={inputClass}
                value={form.industry}
                onChange={(event) => setForm({ ...form, industry: event.target.value })}
                placeholder="Software"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-size">{t("companies.size")}</label>
              <input
                id="company-size"
                className={inputClass}
                value={form.size}
                onChange={(event) => setForm({ ...form, size: event.target.value })}
                placeholder="11-50"
              />
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              {saving ? t("common.saving") : editingId ? t("common.saveChanges") : t("companies.new")}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className={secondaryButtonClass}
            >{t("common.cancel")}</button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          className={`${inputClass} max-w-sm`}
          placeholder={t("companies.search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <p className="text-[12px] text-[var(--subtle)]">{t("companies.result", { count: items.length })}</p>
      </div>

      <div className={`overflow-hidden ${cardClass}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] uppercase tracking-[0.06em] text-[var(--subtle)]">
              <tr>
                <th className="px-4 py-3 font-medium">{t("common.name")}</th>
                <th className="px-4 py-3 font-medium">{t("companies.domain")}</th>
                <th className="px-4 py-3 font-medium">{t("companies.industry")}</th>
                <th className="px-4 py-3 font-medium">{t("companies.size")}</th>
                <th className="px-4 py-3 font-medium">{t("common.created")}</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="group border-b border-[var(--border-subtle)] transition-colors last:border-0 hover:bg-[var(--surface-subtle)]">
                  <td className="px-4 py-3.5 font-medium text-[var(--foreground)]">{item.name}</td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{item.domain ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{item.industry ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{item.size ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{formatDate(item.created_at)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-3 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="text-[13px] font-medium text-[var(--muted)] transition hover:text-[var(--foreground)]"
                      >{t("common.edit")}</button>
                      <button type="button" onClick={() => remove(item)} className={dangerButtonClass}>{t("common.delete")}</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--muted)]">{t("companies.empty")}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
