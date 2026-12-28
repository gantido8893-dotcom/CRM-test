"use client";

import { useCallback, useEffect, useState } from "react";
import {
  cardClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/ui";
import {
  getEmailThread,
  linkEmailThread,
  listCompanies,
  listContacts,
  listDeals,
  listEmailThreads,
  type Company,
  type Contact,
  type Deal,
  type EmailThread,
  type EmailThreadDetail,
} from "@/lib/crm";
import { usePreferences } from "@/components/preferences";

export default function EmailsPage() {
  const { t } = usePreferences();
  const [threads, setThreads] = useState<EmailThread[]>([]);
  const [selected, setSelected] = useState<EmailThreadDetail | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [link, setLink] = useState({ contact_id: "", company_id: "", deal_id: "" });

  const refreshThreads = useCallback(async () => {
    const items = await listEmailThreads();
    setThreads(items);
    return items;
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([listEmailThreads(), listContacts(), listCompanies(), listDeals()])
      .then(([threadsData, contactData, companyData, dealData]) => {
        if (!active) return;
        setThreads(threadsData);
        setContacts(contactData);
        setCompanies(companyData);
        setDeals(dealData);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : t("emails.loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  async function openThread(thread: EmailThread) {
    try {
      const detail = await getEmailThread(thread.id);
      setSelected(detail);
      setLink({
        contact_id: detail.thread.contact_id ?? "",
        company_id: detail.thread.company_id ?? "",
        deal_id: detail.thread.deal_id ?? "",
      });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("emails.threadError"));
    }
  }

  async function saveLink() {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await linkEmailThread(selected.thread.id, {
        contact_id: link.contact_id || null,
        company_id: link.company_id || null,
        deal_id: link.deal_id || null,
      });
      setSelected({ ...selected, thread: updated });
      await refreshThreads();
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("emails.linkError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--subtle)]">{t("emails.eyebrow")}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("emails.title")}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {loading ? t("common.loading") : t("emails.count", { count: threads.length })}
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)] ">
          {error}
        </p>
      ) : null}

      <div className="grid min-h-[60vh] gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className={`${cardClass} overflow-hidden p-2`}>
          <div className="space-y-1">
            {threads.map((thread) => {
              const active = selected?.thread.id === thread.id;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => openThread(thread)}
                  className={`w-full rounded-lg px-3 py-3 text-left text-sm transition ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)] shadow-sm"
                      : "hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <p className="truncate font-medium">
                    {thread.subject ?? t("emails.noSubject")}
                  </p>
                  <p className={`truncate text-xs ${active ? "opacity-80" : "text-[var(--muted)]"}`}>
                    {thread.contact_name ?? thread.company_name ?? t("emails.unlinked")}{t("emails.via")}
                    {t("emails.msg", { count: thread.message_count })}
                  </p>
                </button>
              );
            })}
            {!loading && threads.length === 0 ? (
              <p className="px-2 py-4 text-sm text-[var(--muted)]">
                {t("emails.empty")}
              </p>
            ) : null}
          </div>
        </section>

        <section className={`${cardClass} min-w-0 p-5`}>
          {!selected ? (
            <p className="text-sm text-[var(--muted)]">{t("emails.selectThread")}</p>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium">
                  {selected.thread.subject ?? t("emails.noSubject")}
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  {t("emails.messagesVia", { count: selected.messages.length, name: selected.thread.contact_name ?? t("emails.noContact") })}
                  {selected.thread.linked_manually ? t("emails.manual") : ""}
                </p>
              </div>

              <div className="max-h-[45vh] space-y-3 overflow-y-auto pr-1">
                {selected.messages.map((message) => (
                  <article
                    key={message.id}
                    className="rounded-lg border border-[var(--border)] p-3 text-sm"
                  >
                    <header className="flex flex-wrap justify-between gap-2 text-xs text-[var(--muted)]">
                      <span>
                        {message.direction === "outbound" ? t("emails.you") : message.from_name || message.from_email}
                        {message.from_email ? ` <${message.from_email}>` : ""}
                      </span>
                      <span>{message.sent_at ? new Date(message.sent_at).toLocaleString() : ""}</span>
                    </header>
                    <p className="mt-2 whitespace-pre-wrap break-words text-[var(--foreground-secondary)]">
                      {message.body_text ?? message.snippet ?? t("emails.noContent")}
                    </p>
                  </article>
                ))}
              </div>

              <div className="rounded-lg border border-[var(--border)] p-3">
                <p className="mb-2 text-sm font-medium">{t("emails.linkThread")}</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className={labelClass} htmlFor="link-contact">{t("common.contact")}</label>
                    <select
                      id="link-contact"
                      className={inputClass}
                      value={link.contact_id}
                      onChange={(e) => setLink({ ...link, contact_id: e.target.value })}
                    >
                      <option value="">{t("common.none")}</option>
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.first_name} {c.last_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="link-company">{t("common.company")}</label>
                    <select
                      id="link-company"
                      className={inputClass}
                      value={link.company_id}
                      onChange={(e) => setLink({ ...link, company_id: e.target.value })}
                    >
                      <option value="">{t("common.none")}</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="link-deal">{t("common.deal")}</label>
                    <select
                      id="link-deal"
                      className={inputClass}
                      value={link.deal_id}
                      onChange={(e) => setLink({ ...link, deal_id: e.target.value })}
                    >
                      <option value="">{t("common.none")}</option>
                      {deals.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    className={primaryButtonClass}
                    disabled={saving}
                    onClick={saveLink}
                  >
                    {saving ? t("common.saving") : t("emails.saveLink")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
