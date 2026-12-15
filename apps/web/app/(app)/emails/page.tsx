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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#888]">Inbox</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#171717]">Emails</h1>
        <p className="mt-1 text-sm text-[#666]">
          {loading ? "Loading..." : `${threads.length} synced threads`}
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-[#fee] bg-[#fff5f5] px-3 py-2 text-sm text-[#c00] ">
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
                      ? "bg-[#171717] text-white shadow-sm"
                      : "hover:bg-[#fafafa]"
                  }`}
                >
                  <p className="truncate font-medium">
                    {thread.subject ?? "(no subject)"}
                  </p>
                  <p className={`truncate text-xs ${active ? "opacity-80" : "text-[#666]"}`}>
                    {thread.contact_name ?? thread.company_name ?? "Unlinked"} ·{" "}
                    {thread.message_count} msg
                  </p>
                </button>
              );
            })}
            {!loading && threads.length === 0 ? (
              <p className="px-2 py-4 text-sm text-[#666]">
                No threads yet. Connect a mailbox and run a sync on the Integrations page.
              </p>
            ) : null}
          </div>
        </section>

        <section className={`${cardClass} min-w-0 p-5`}>
          {!selected ? (
            <p className="text-sm text-[#666]">Select a thread to view messages.</p>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium">
                  {selected.thread.subject ?? "(no subject)"}
                </h2>
                <p className="text-xs text-[#666]">
                  {selected.messages.length} messages · linked to{" "}
                  {selected.thread.contact_name ?? "no contact"}
                  {selected.thread.linked_manually ? " (manual)" : ""}
                </p>
              </div>

              <div className="max-h-[45vh] space-y-3 overflow-y-auto pr-1">
                {selected.messages.map((message) => (
                  <article
                    key={message.id}
                    className="rounded-lg border border-[#eaeaea] p-3 text-sm"
                  >
                    <header className="flex flex-wrap justify-between gap-2 text-xs text-[#666]">
                      <span>
                        {message.direction === "outbound" ? "You" : message.from_name || message.from_email}
                        {message.from_email ? ` <${message.from_email}>` : ""}
                      </span>
                      <span>{message.sent_at ? new Date(message.sent_at).toLocaleString() : ""}</span>
                    </header>
                    <p className="mt-2 whitespace-pre-wrap break-words text-[#444]">
                      {message.body_text ?? message.snippet ?? "(no content)"}
                    </p>
                  </article>
                ))}
              </div>

              <div className="rounded-lg border border-[#eaeaea] p-3">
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
