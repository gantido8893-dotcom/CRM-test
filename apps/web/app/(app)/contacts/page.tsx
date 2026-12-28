"use client";

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  cardClass,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import {
  createContact,
  deleteContact,
  listCompanies,
  listContacts,
  updateContact,
  type Company,
  type Contact,
  type ContactInput,
} from "@/lib/crm";
import { formatDate } from "@/lib/format";
import { usePreferences } from "@/components/preferences";

type FormState = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  title: string;
  company_id: string;
};

const emptyForm: FormState = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  title: "",
  company_id: "",
};

export default function ContactsPage() {
  return (
    <Suspense>
      <ContactsPageInner />
    </Suspense>
  );
}

function ContactsPageInner() {
  const { t } = usePreferences();
  const [items, setItems] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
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

  const companyNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const company of companies) map.set(company.id, company.name);
    return map;
  }, [companies]);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    listCompanies()
      .then(setCompanies)
      .catch(() => setCompanies([]));
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await listContacts(search);
      setItems(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("contacts.loadError"));
    } finally {
      setLoading(false);
    }
  }, [search, t]);

  useEffect(() => {
    let active = true;
    listContacts(search)
      .then((data) => {
        if (!active) return;
        setItems(data);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t("contacts.loadError"));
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

  function startEdit(item: Contact) {
    setEditingId(item.id);
    setForm({
      first_name: item.first_name,
      last_name: item.last_name,
      email: item.email ?? "",
      phone: item.phone ?? "",
      title: item.title ?? "",
      company_id: item.company_id ?? "",
    });
    setShowForm(true);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.first_name.trim()) {
      setError(t("contacts.firstNameRequired"));
      return;
    }
    const payload: ContactInput = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      title: form.title.trim() || null,
      company_id: form.company_id || null,
    };
    setSaving(true);
    try {
      if (editingId) {
        const current = items.find((item) => item.id === editingId);
        payload.owner_id = current?.owner_id ?? null;
        await updateContact(editingId, payload);
      } else {
        await createContact(payload);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("contacts.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Contact) {
    const name = `${item.first_name} ${item.last_name}`.trim();
    if (!window.confirm(t("contacts.confirmDelete", { name }))) return;
    try {
      await deleteContact(item.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("contacts.deleteError"));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--subtle)]">{t("contacts.eyebrow")}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("contacts.title")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{loading ? t("common.loading") : t("contacts.count", { count: items.length })}</p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>{t("contacts.new")}</button>
      </div>

      {error ? <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)]">{error}</p> : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--foreground)]">{editingId ? t("contacts.edit") : t("contacts.new")}</p>
              <p className="mt-1 text-[12px] text-[var(--muted)]">{t("contacts.formSubtitle")}</p>
            </div>
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="text-[13px] text-[var(--muted)] transition hover:text-[var(--foreground)]">{t("common.close")}</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="contact-first">{t("contacts.firstName")}</label>
              <input id="contact-first" className={inputClass} value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-last">{t("contacts.lastName")}</label>
              <input id="contact-last" className={inputClass} value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-email">{t("contacts.email")}</label>
              <input id="contact-email" type="email" className={inputClass} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-phone">{t("contacts.phone")}</label>
              <input id="contact-phone" className={inputClass} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-title">{t("contacts.titleField")}</label>
              <input id="contact-title" className={inputClass} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-company">{t("common.company")}</label>
              <select id="contact-company" className={inputClass} value={form.company_id} onChange={(event) => setForm({ ...form, company_id: event.target.value })}>
                <option value="">{t("contacts.noCompany")}</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>{saving ? t("common.saving") : editingId ? t("common.saveChanges") : t("contacts.new")}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className={secondaryButtonClass}>{t("common.cancel")}</button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <input className={`${inputClass} max-w-sm`} placeholder={t("contacts.search")} value={query} onChange={(event) => setQuery(event.target.value)} />
        <p className="text-[12px] text-[var(--subtle)]">{t("contacts.result", { count: items.length })}</p>
      </div>

      <div className={`overflow-hidden ${cardClass}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] uppercase tracking-[0.06em] text-[var(--subtle)]">
              <tr>
                <th className="px-4 py-3 font-medium">{t("common.name")}</th>
                <th className="px-4 py-3 font-medium">{t("common.company")}</th>
                <th className="px-4 py-3 font-medium">{t("contacts.email")}</th>
                <th className="px-4 py-3 font-medium">{t("contacts.phone")}</th>
                <th className="px-4 py-3 font-medium">{t("common.created")}</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="group border-b border-[var(--border-subtle)] transition-colors last:border-0 hover:bg-[var(--surface-subtle)]">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[var(--foreground)]">{`${item.first_name} ${item.last_name}`.trim()}</p>
                    {item.title ? <p className="mt-0.5 text-[12px] text-[var(--subtle)]">{item.title}</p> : null}
                  </td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{item.company_id ? companyNames.get(item.company_id) ?? "-" : "-"}</td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{item.email ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{item.phone ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[var(--muted)]">{formatDate(item.created_at)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-3 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                      <button type="button" onClick={() => startEdit(item)} className="text-[13px] font-medium text-[var(--muted)] transition hover:text-[var(--foreground)]">{t("common.edit")}</button>
                      <button type="button" onClick={() => remove(item)} className={dangerButtonClass}>{t("common.delete")}</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--muted)]">{t("contacts.empty")}</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
