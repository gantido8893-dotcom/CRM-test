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

export default function CompaniesPage() {
  return (
    <Suspense>
      <CompaniesPageInner />
    </Suspense>
  );
}

function CompaniesPageInner() {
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#888]">Accounts</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#171717]">Companies</h1>
          <p className="mt-1 text-sm text-[#666]">{loading ? "Loading..." : `${items.length} companies`}</p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>
          New company
        </button>
      </div>

      {error ? (
        <p className="rounded-md border border-[#fee] bg-[#fff5f5] px-3 py-2 text-sm text-[#c00]">{error}</p>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[#171717]">{editingId ? "Edit company" : "New company"}</p>
              <p className="mt-1 text-[12px] text-[#666]">Keep account details up to date.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="text-[13px] text-[#666] transition hover:text-[#171717]"
            >
              Close
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="company-name">Name</label>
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
              <label className={labelClass} htmlFor="company-domain">Domain</label>
              <input
                id="company-domain"
                className={inputClass}
                value={form.domain}
                onChange={(event) => setForm({ ...form, domain: event.target.value })}
                placeholder="acme.com"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-industry">Industry</label>
              <input
                id="company-industry"
                className={inputClass}
                value={form.industry}
                onChange={(event) => setForm({ ...form, industry: event.target.value })}
                placeholder="Software"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="company-size">Size</label>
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
              {saving ? "Saving..." : editingId ? "Save changes" : "Create company"}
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          className={`${inputClass} max-w-sm`}
          placeholder="Search companies..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <p className="text-[12px] text-[#888]">{items.length} result{items.length === 1 ? "" : "s"}</p>
      </div>

      <div className={`overflow-hidden ${cardClass}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#eaeaea] bg-[#fafafa] text-[11px] uppercase tracking-[0.06em] text-[#888]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Domain</th>
                <th className="px-4 py-3 font-medium">Industry</th>
                <th className="px-4 py-3 font-medium">Size</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="group border-b border-[#f0f0f0] transition-colors last:border-0 hover:bg-[#fafafa]">
                  <td className="px-4 py-3.5 font-medium text-[#171717]">{item.name}</td>
                  <td className="px-4 py-3.5 text-[#666]">{item.domain ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[#666]">{item.industry ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[#666]">{item.size ?? "-"}</td>
                  <td className="px-4 py-3.5 text-[#666]">{formatDate(item.created_at)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-3 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="text-[13px] font-medium text-[#666] transition hover:text-[#171717]"
                      >
                        Edit
                      </button>
                      <button type="button" onClick={() => remove(item)} className={dangerButtonClass}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#666]">
                    No companies yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
