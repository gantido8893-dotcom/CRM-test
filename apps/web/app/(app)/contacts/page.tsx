"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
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
  const [items, setItems] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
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
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Contacts</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {loading ? "Loading..." : `${items.length} total`}
          </p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>
          New contact
        </button>
      </div>

      {error ? (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`mt-4 ${cardClass} p-4`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="contact-first">
                First name
              </label>
              <input
                id="contact-first"
                className={inputClass}
                value={form.first_name}
                onChange={(event) =>
                  setForm({ ...form, first_name: event.target.value })
                }
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-last">
                Last name
              </label>
              <input
                id="contact-last"
                className={inputClass}
                value={form.last_name}
                onChange={(event) =>
                  setForm({ ...form, last_name: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-email">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                className={inputClass}
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-phone">
                Phone
              </label>
              <input
                id="contact-phone"
                className={inputClass}
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-title">
                Title
              </label>
              <input
                id="contact-title"
                className={inputClass}
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact-company">
                Company
              </label>
              <select
                id="contact-company"
                className={inputClass}
                value={form.company_id}
                onChange={(event) =>
                  setForm({ ...form, company_id: event.target.value })
                }
              >
                <option value="">No company</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className={primaryButtonClass}
            >
              {saving ? "Saving..." : editingId ? "Save changes" : "Create"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4">
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Search contacts..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className={`mt-4 overflow-x-auto ${cardClass}`}>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                className="border-b border-zinc-100 last:border-0 dark:border-zinc-900"
              >
                <td className="px-4 py-3 font-medium">
                  {`${item.first_name} ${item.last_name}`.trim()}
                </td>
                <td className="px-4 py-3 text-zinc-500">
                  {item.company_id
                    ? companyNames.get(item.company_id) ?? "-"
                    : "-"}
                </td>
                <td className="px-4 py-3 text-zinc-500">{item.email ?? "-"}</td>
                <td className="px-4 py-3 text-zinc-500">{item.phone ?? "-"}</td>
                <td className="px-4 py-3 text-zinc-500">
                  {formatDate(item.created_at)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="text-sm font-medium hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      className={dangerButtonClass}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  No contacts yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
