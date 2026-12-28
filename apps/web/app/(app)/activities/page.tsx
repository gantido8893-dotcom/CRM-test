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
import { usePreferences } from "@/components/preferences";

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
  const { t } = usePreferences();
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
        setError(err instanceof Error ? err.message : t("activities.loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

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
      setError(t("activities.subjectRequired"));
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
      setError(err instanceof Error ? err.message : t("activities.saveError"));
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
      setError(err instanceof Error ? err.message : t("activities.updateError"));
    }
  }

  async function remove(item: Activity) {
    if (!window.confirm(t("activities.confirmDelete", { subject: item.subject }))) return;
    try {
      await deleteActivity(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("activities.deleteError"));
    }
  }

  function relatedLabel(item: Activity): string {
    if (!item.related_type || !item.related_id) return "-";
    if (item.related_type === "company") {
      return companies.find((c) => c.id === item.related_id)?.name ?? t("common.company");
    }
    if (item.related_type === "contact") {
      const c = contacts.find((c) => c.id === item.related_id);
      return c ? `${c.first_name} ${c.last_name}`.trim() : t("common.contact");
    }
    if (item.related_type === "deal") {
      return deals.find((d) => d.id === item.related_id)?.name ?? t("common.deal");
    }
    return `${item.related_type}:${item.related_id.slice(0, 8)}`;
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--subtle)]">{t("activities.eyebrow")}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("activities.title")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {loading ? t("common.loading") : t("activities.count", { count: visible.length })}
          </p>
        </div>
        <button type="button" onClick={startCreate} className={primaryButtonClass}>{t("activities.new")}</button>
      </div>

      {error ? (
        <p className="mt-4 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)] ">
          {error}
        </p>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="activity-type">{t("activities.type")}</label>
              <select
                id="activity-type"
                className={inputClass}
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="task">{t("activities.task")}</option>
                <option value="call">{t("activities.call")}</option>
                <option value="meeting">{t("activities.meeting")}</option>
                <option value="note">{t("activities.note")}</option>
                <option value="email">{t("activities.email")}</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="activity-subject">{t("common.subject")}</label>
              <input
                id="activity-subject"
                className={inputClass}
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="activity-due">{t("activities.dueAt")}</label>
              <input
                id="activity-due"
                type="datetime-local"
                className={inputClass}
                value={form.due_at}
                onChange={(e) => setForm({ ...form, due_at: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="activity-related-type">{t("activities.relatedTo")}</label>
              <select
                id="activity-related-type"
                className={inputClass}
                value={form.related_type}
                onChange={(e) =>
                  setForm({ ...form, related_type: e.target.value, related_id: "" })
                }
              >
                <option value="">{t("common.none")}</option>
                <option value="company">{t("common.company")}</option>
                <option value="contact">{t("common.contact")}</option>
                <option value="deal">{t("common.deal")}</option>
              </select>
            </div>
            {form.related_type ? (
              <div>
                <label className={labelClass} htmlFor="activity-related-id">{t("activities.record")}</label>
                <select
                  id="activity-related-id"
                  className={inputClass}
                  value={form.related_id}
                  onChange={(e) => setForm({ ...form, related_id: e.target.value })}
                >
                  <option value="">{t("activities.select")}</option>
                  {relatedOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="activity-body">{t("activities.notes")}</label>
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
              {saving ? t("common.saving") : editingId ? t("common.saveChanges") : t("common.create")}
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

      <div className="flex flex-wrap gap-2">
        {(["all", "open", "done"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === value
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-subtle)]"
            }`}
          >
            {value === "all" ? t("activities.all") : value === "open" ? t("activities.open") : t("activities.done")}
          </button>
        ))}
      </div>

      <div className={`overflow-hidden ${cardClass}`}>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] uppercase tracking-[0.06em] text-[var(--subtle)]">
            <tr>
              <th className="px-4 py-3">{t("activities.done")}</th>
              <th className="px-4 py-3">{t("activities.type")}</th>
              <th className="px-4 py-3">{t("common.subject")}</th>
              <th className="px-4 py-3">{t("activities.related")}</th>
              <th className="px-4 py-3">{t("activities.due")}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr
                key={item.id}
                className="group border-b border-[var(--border-subtle)] transition-colors last:border-0 hover:bg-[var(--surface-subtle)]"
              >
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={!!item.completed_at}
                    onChange={() => void toggleDone(item)}
                    aria-label={t("activities.markDone", { subject: item.subject })}
                  />
                </td>
                <td className="px-4 py-3 capitalize text-[var(--muted)]">{item.type}</td>
                <td className="px-4 py-3">
                  <p className={`font-medium ${item.completed_at ? "text-[var(--subtle)] line-through" : ""}`}>
                    {item.subject}
                  </p>
                  {item.body ? (
                    <p className="mt-1 max-w-md truncate text-xs text-[var(--muted)]">
                      {item.body}
                    </p>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-[var(--muted)]">{relatedLabel(item)}</td>
                <td className="px-4 py-3 text-[var(--muted)]">
                  {item.due_at ? formatDate(item.due_at) : "-"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="text-[13px] font-medium text-[var(--muted)] transition hover:text-[var(--foreground)]"
                    >{t("common.edit")}</button>
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      className={dangerButtonClass}
                    >{t("common.delete")}</button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[var(--muted)]">{t("activities.empty")}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
