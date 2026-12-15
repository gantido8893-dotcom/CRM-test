"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  cardClass,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import {
  createActivity,
  deleteActivity,
  listActivities,
  listCompanies,
  listContacts,
  listDeals,
  updateActivity,
  type Activity,
  type ActivityInput,
  type Company,
  type Contact,
  type Deal,
} from "@/lib/crm";
import { formatDate } from "@/lib/format";

type FormState = {
  type: string;
  subject: string;
  body: string;
  due_at: string;
  related_type: string;
  related_id: string;
};

const emptyForm: FormState = {
  type: "task",
  subject: "",
  body: "",
  due_at: "",
  related_type: "",
  related_id: "",
};

function toLocalDateTimeInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toISOOrNull(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export default function ActivitiesPage() {
  const [items, setItems] = useState<Activity[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");

  useEffect(() => {
    let active = true;
    Promise.all([listActivities(), listCompanies(), listContacts(), listDeals()])
      .then(([activityData, companyData, contactData, dealData]) => {
        if (!active) return;
        setItems(activityData);
        setCompanies(companyData);
        setContacts(contactData);
        setDeals(dealData);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load activities");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const relatedOptions = useMemo(() => {
    if (form.related_type === "company") {
      return companies.map((c) => ({ id: c.id, label: c.name }));
    }
    if (form.related_type === "contact") {
      return contacts.map((c) => ({
        id: c.id,
        label: `${c.first_name} ${c.last_name}`.trim(),
      }));
    }
    if (form.related_type === "deal") {
      return deals.map((d) => ({ id: d.id, label: d.name }));
    }
    return [];
  }, [form.related_type, companies, contacts, deals]);

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (filter === "open") return !item.completed_at;
      if (filter === "done") return !!item.completed_at;
      return true;
    });
  }, [items, filter]);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
  }

  function startEdit(item: Activity) {
    setEditingId(item.id);
    setForm({
      type: item.type,
      subject: item.subject,
      body: item.body ?? "",
      due_at: toLocalDateTimeInput(item.due_at),
      related_type: item.related_type ?? "",
      related_id: item.related_id ?? "",
    });
    setShowForm(true);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.subject.trim()) {
      setError("Subject is required");
      return;
    }
    const current = items.find((item) => item.id === editingId);
    const payload: ActivityInput = {
      type: form.type,
      subject: form.subject.trim(),
      body: form.body.trim() || null,
      due_at: toISOOrNull(form.due_at),
      completed_at: current?.completed_at ?? null,
      related_type: form.related_type || null,
      related_id: form.related_id || null,
    };
    setSaving(true);
    try {
      if (editingId) {
        payload.owner_id = current?.owner_id ?? null;
        const updated = await updateActivity(editingId, payload);
        setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      } else {
        const created = await createActivity(payload);
        setItems((prev) => [created, ...prev]);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save activity");
    } finally {
      setSaving(false);
    }
  }

  async function toggleDone(item: Activity) {
    const payload: ActivityInput = {
      type: item.type,
      subject: item.subject,
      body: item.body,
      due_at: item.due_at,
      completed_at: item.completed_at ? null : new Date().toISOString(),
      related_type: item.related_type,
      related_id: item.related_id,
      owner_id: item.owner_id,
    };
    try {
      const updated = await updateActivity(item.id, payload);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update activity");
    }
  }

  async function remove(item: Activity) {
    if (!window.confirm(`Delete "${item.subject}"?`)) return;
    try {
      await deleteActivity(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete activity");
    }
  }

  function relatedLabel(item: Activity): string {
    if (!item.related_type || !item.related_id) return "-";
    if (item.related_type === "company") {
      return companies.find((c) => c.id === item.related_id)?.name ?? "Company";
    }
    if (item.related_type === "contact") {
      const c = contacts.find((c) => c.id === item.related_id);
      return c ? `${c.first_name} ${c.last_name}`.trim() : "Contact";
    }
    if (item.related_type === "deal") {
      return deals.find((d) => d.id === item.related_id)?.name ?? "Deal";
    }
    return `${item.related_type}:${item.related_id.slice(0, 8)}`;
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#888]">Work</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#171717]">Activities</h1>
          <p className="mt-1 text-sm text-[#666]">
            {loading ? "Loading..." : `${visible.length} shown`}
          </p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>
          New activity
        </button>
      </div>

      {error ? (
        <p className="mt-4 rounded-md border border-[#fee] bg-[#fff5f5] px-3 py-2 text-sm text-[#c00] ">
          {error}
        </p>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="activity-type">Type</label>
              <select
                id="activity-type"
                className={inputClass}
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="task">Task</option>
                <option value="call">Call</option>
                <option value="meeting">Meeting</option>
                <option value="note">Note</option>
                <option value="email">Email</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="activity-subject">Subject</label>
              <input
                id="activity-subject"
                className={inputClass}
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="activity-due">Due at</label>
              <input
                id="activity-due"
                type="datetime-local"
                className={inputClass}
                value={form.due_at}
                onChange={(e) => setForm({ ...form, due_at: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="activity-related-type">Related to</label>
              <select
                id="activity-related-type"
                className={inputClass}
                value={form.related_type}
                onChange={(e) =>
                  setForm({ ...form, related_type: e.target.value, related_id: "" })
                }
              >
                <option value="">None</option>
                <option value="company">Company</option>
                <option value="contact">Contact</option>
                <option value="deal">Deal</option>
              </select>
            </div>
            {form.related_type ? (
              <div>
                <label className={labelClass} htmlFor="activity-related-id">Record</label>
                <select
                  id="activity-related-id"
                  className={inputClass}
                  value={form.related_id}
                  onChange={(e) => setForm({ ...form, related_id: e.target.value })}
                >
                  <option value="">Select...</option>
                  {relatedOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="activity-body">Notes</label>
              <textarea
                id="activity-body"
                className={`${inputClass} min-h-24`}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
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

      <div className="flex flex-wrap gap-2">
        {(["all", "open", "done"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === value
                ? "bg-[#171717] text-white"
                : "border border-[#eaeaea] text-[#666] hover:bg-[#fafafa]"
            }`}
          >
            {value === "all" ? "All" : value === "open" ? "Open" : "Done"}
          </button>
        ))}
      </div>

      <div className={`overflow-hidden ${cardClass}`}>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#eaeaea] bg-[#fafafa] text-[11px] uppercase tracking-[0.06em] text-[#888]">
            <tr>
              <th className="px-4 py-3">Done</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Related</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr
                key={item.id}
                className="group border-b border-[#f0f0f0] transition-colors last:border-0 hover:bg-[#fafafa]"
              >
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={!!item.completed_at}
                    onChange={() => void toggleDone(item)}
                    aria-label={`Mark ${item.subject} done`}
                  />
                </td>
                <td className="px-4 py-3 capitalize text-[#666]">{item.type}</td>
                <td className="px-4 py-3">
                  <p className={`font-medium ${item.completed_at ? "text-[#888] line-through" : ""}`}>
                    {item.subject}
                  </p>
                  {item.body ? (
                    <p className="mt-1 max-w-md truncate text-xs text-[#666]">
                      {item.body}
                    </p>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-[#666]">{relatedLabel(item)}</td>
                <td className="px-4 py-3 text-[#666]">
                  {item.due_at ? formatDate(item.due_at) : "-"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="text-[13px] font-medium text-[#666] transition hover:text-[#171717]"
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
            {!loading && visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#666]">
                  No activities yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
