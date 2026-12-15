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
      setError(err instanceof Error ? err.message : "Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, [search]);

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
        setError(err instanceof Error ? err.message : "Failed to load contacts");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search]);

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
      setError("First name is required");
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
      setError(err instanceof Error ? err.message : "Failed to save contact");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Contact) {
    const name = `${item.first_name} ${item.last_name}`.trim();
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await deleteContact(item.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete contact");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#888]">People</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#171717]">Contacts</h1>
          <p className="mt-1 text-sm text-[#666]">{loading ? "Loading..." : `${items.length} contacts`}</p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>
          New contact
        </button>
      </div>

      {error ? <p className="rounded-md border border-[#fee] bg-[#fff5f5] px-3 py-2 text-sm text-[#c00]">{error}</p> : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[#171717]">{editingId ? "Edit contact" : "New contact"}</p>
              <p className="mt-1 text-[12px] text-[#666]">Store the details you need to follow up.</p>
            </div>
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="text-[13px] text-[#666] transition hover:text-[#171717]">Close</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="contact-first">First name</label>
              <input id="contact-first" className={inputClass} value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-last">Last name</label>
              <input id="contact-last" className={inputClass} value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-email">Email</label>
              <input id="contact-email" type="email" className={inputClass} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-phone">Phone</label>
              <input id="contact-phone" className={inputClass} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-title">Title</label>
              <input id="contact-title" className={inputClass} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-company">Company</label>
              <select id="contact-company" className={inputClass} value={form.company_id} onChange={(event) => setForm({ ...form, company_id: event.target.value })}>
                <option value="">No company</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>{saving ? "Saving..." : editingId ? "Save changes" : "Create contact"}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className={secondaryButtonClass}>Cancel</button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <input className={`${inputClass} max-w-sm`} placeholder="Search contacts..." value={query} onChange={(event) => setQuery(event.target.value)} />
        <p className="text-[12px] text-[#888]">{items.length} result{items.length === 1 ? "" : "s"}</p>
      </div>

      <div className={`overflow-hidden ${cardClass}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#eaeaea] bg-[#fafafa] text-[11px] uppercase tracking-[0.06em] text-[#888]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="group border-b border-[#f0f0f0] transition-colors last:border-0 hover:bg-[#fafafa]">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#171717]">{`${item.first_name} ${item.last_name}`.trim()}</p>
                    {item.title ? <p className="mt-0.5 text-[12px] text-[#888]">{item.title}</p> : null}
                  </td>
                  <td className="px-4 py-3.5 text-[#666]">{item.company_id ? companyNames.get(item.company_id) ?? "-" : "-"}</td>
                  <td className="px-4 py-3.5 text-[#666]">{item.email ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[#666]">{item.phone ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[#666]">{formatDate(item.created_at)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-3 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                      <button type="button" onClick={() => startEdit(item)} className="text-[13px] font-medium text-[#666] transition hover:text-[#171717]">Edit</button>
                      <button type="button" onClick={() => remove(item)} className={dangerButtonClass}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[#666]">No contacts yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
