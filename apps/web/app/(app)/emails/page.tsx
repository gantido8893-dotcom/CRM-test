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

export default function EmailsPage() {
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
        if (active) setError(err instanceof Error ? err.message : "Failed to load emails");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
      setError(err instanceof Error ? err.message : "Failed to load thread");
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
      setError(err instanceof Error ? err.message : "Failed to link thread");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Emails</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {loading ? "Loading..." : `${threads.length} synced threads`}
        </p>
      </div>

      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${cardClass} p-3 lg:col-span-1`}>
          <div className="space-y-1">
            {threads.map((thread) => {
              const active = selected?.thread.id === thread.id;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => openThread(thread)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                    active
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-black"
                      : "hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  }`}
                >
                  <p className="truncate font-medium">
                    {thread.subject ?? "(no subject)"}
                  </p>
                  <p className={`truncate text-xs ${active ? "opacity-80" : "text-zinc-500"}`}>
                    {thread.contact_name ?? thread.company_name ?? "Unlinked"} ·{" "}
                    {thread.message_count} msg
                  </p>
                </button>
              );
            })}
            {!loading && threads.length === 0 ? (
              <p className="px-2 py-4 text-sm text-zinc-500">
                No threads yet. Connect a mailbox and run a sync on the Integrations page.
              </p>
            ) : null}
          </div>
        </section>

        <section className={`${cardClass} p-4 lg:col-span-2`}>
          {!selected ? (
            <p className="text-sm text-zinc-500">Select a thread to view messages.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium">
                  {selected.thread.subject ?? "(no subject)"}
                </h2>
                <p className="text-xs text-zinc-500">
                  {selected.messages.length} messages · linked to{" "}
                  {selected.thread.contact_name ?? "no contact"}
                  {selected.thread.linked_manually ? " (manual)" : ""}
                </p>
              </div>

              <div className="space-y-3">
                {selected.messages.map((message) => (
                  <article
                    key={message.id}
                    className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800"
                  >
                    <header className="flex flex-wrap justify-between gap-2 text-xs text-zinc-500">
                      <span>
                        {message.direction === "outbound" ? "You" : message.from_name || message.from_email}
                        {message.from_email ? ` <${message.from_email}>` : ""}
                      </span>
                      <span>{message.sent_at ? new Date(message.sent_at).toLocaleString() : ""}</span>
                    </header>
                    <p className="mt-2 whitespace-pre-wrap break-words text-zinc-700 dark:text-zinc-300">
                      {message.body_text ?? message.snippet ?? "(no content)"}
                    </p>
                  </article>
                ))}
              </div>

              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="mb-2 text-sm font-medium">Link this thread</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className={labelClass} htmlFor="link-contact">Contact</label>
                    <select
                      id="link-contact"
                      className={inputClass}
                      value={link.contact_id}
                      onChange={(e) => setLink({ ...link, contact_id: e.target.value })}
                    >
                      <option value="">None</option>
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.first_name} {c.last_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="link-company">Company</label>
                    <select
                      id="link-company"
                      className={inputClass}
                      value={link.company_id}
                      onChange={(e) => setLink({ ...link, company_id: e.target.value })}
                    >
                      <option value="">None</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="link-deal">Deal</label>
                    <select
                      id="link-deal"
                      className={inputClass}
                      value={link.deal_id}
                      onChange={(e) => setLink({ ...link, deal_id: e.target.value })}
                    >
                      <option value="">None</option>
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
                    {saving ? "Saving..." : "Save link"}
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
