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

type FormState = {
  name: string;
  domain: string;
  industry: string;
  size: string;
};

const emptyForm: FormState = { name: "", domain: "", industry: "", size: "" };

export default function CompaniesPage() { return <Suspense><CompaniesPageInner /></Suspense>; }

function CompaniesPageInner() {
  const [items, setItems] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1");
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
      setError(err instanceof Error ? err.message : "Failed to load companies");
    } finally {
      setLoading(false);
    }
  }, [search]);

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
        setError(err instanceof Error ? err.message : "Failed to load companies");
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
      setError("Name is required");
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
      setError(err instanceof Error ? err.message : "Failed to save company");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Company) {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    try {
      await deleteCompany(item.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete company");
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Companies</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {loading ? "Loading..." : `${items.length} total`}
          </p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>
          New company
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
              <label className={labelClass} htmlFor="company-name">
                Name
              </label>
              <input
                id="company-name"
                className={inputClass}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-domain">
                Domain
              </label>
              <input
                id="company-domain"
                className={inputClass}
                value={form.domain}
                onChange={(event) =>
                  setForm({ ...form, domain: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-industry">
                Industry
              </label>
              <input
                id="company-industry"
                className={inputClass}
                value={form.industry}
                onChange={(event) =>
                  setForm({ ...form, industry: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-size">
                Size
              </label>
              <input
                id="company-size"
                className={inputClass}
                value={form.size}
                onChange={(event) =>
                  setForm({ ...form, size: event.target.value })
                }
              />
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
          placeholder="Search companies..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className={`mt-4 overflow-x-auto ${cardClass}`}>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Domain</th>
              <th className="px-4 py-3">Industry</th>
              <th className="px-4 py-3">Size</th>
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
                <td className="px-4 py-3 font-medium">{item.name}</td>
                <td className="px-4 py-3 text-zinc-500">{item.domain ?? "-"}</td>
                <td className="px-4 py-3 text-zinc-500">
                  {item.industry ?? "-"}
                </td>
                <td className="px-4 py-3 text-zinc-500">{item.size ?? "-"}</td>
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
                  No companies yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
