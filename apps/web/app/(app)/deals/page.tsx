"use client";

import { Suspense, useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import {
  cardClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import {
  createDeal,
  deleteDeal,
  listCompanies,
  listDeals,
  listPipelines,
  updateDeal,
  type Company,
  type Deal,
  type DealInput,
  type Pipeline,
  type Stage,
} from "@/lib/crm";
import { formatMoney } from "@/lib/format";
import { usePreferences } from "@/components/preferences";

type FormState = {
  name: string;
  amount: string;
  currency: string;
  company_id: string;
  stage_id: string;
  expected_close_date: string;
};

const emptyForm: FormState = {
  name: "",
  amount: "",
  currency: "PHP",
  company_id: "",
  stage_id: "",
  expected_close_date: "",
};

function toInput(deal: Deal): DealInput {
  return {
    name: deal.name,
    company_id: deal.company_id,
    contact_id: deal.contact_id,
    pipeline_id: deal.pipeline_id,
    stage_id: deal.stage_id,
    amount: deal.amount,
    currency: deal.currency,
    probability: deal.probability,
    expected_close_date: deal.expected_close_date,
    owner_id: deal.owner_id,
    status: deal.status,
    lost_reason: deal.lost_reason,
  };
}

export default function DealsPage() {
  return (
    <Suspense>
      <DealsPageInner />
    </Suspense>
  );
}

function DealsPageInner() {
  const { t } = usePreferences();
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [pipelineId, setPipelineId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const stages = useMemo(
    () => pipelines.find((pipeline) => pipeline.id === pipelineId)?.stages ?? [],
    [pipelines, pipelineId],
  );

  const companyNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const company of companies) map.set(company.id, company.name);
    return map;
  }, [companies]);

  const pipelineDeals = useMemo(
    () => deals.filter((deal) => deal.pipeline_id === pipelineId),
    [deals, pipelineId],
  );

  const totals = useMemo(() => {
    const map = new Map<string, number>();
    for (const deal of pipelineDeals) {
      if (deal.status !== "open") continue;
      map.set(deal.currency, (map.get(deal.currency) ?? 0) + Number(deal.amount));
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [pipelineDeals]);

  useEffect(() => {
    async function boot() {
      try {
        const [pipelineData, dealData, companyData] = await Promise.all([
          listPipelines(),
          listDeals(),
          listCompanies(),
        ]);
        setPipelines(pipelineData);
        setDeals(dealData);
        setCompanies(companyData);
        const initial = pipelineData.find((pipeline) => pipeline.is_default) ?? pipelineData[0];
        if (initial) setPipelineId(initial.id);
        if (new URLSearchParams(window.location.search).get("new") === "1") setShowForm(true);
        setError("");
      } catch (err) {
        setError(err instanceof Error ? err.message : t("deals.loadError"));
      } finally {
        setLoading(false);
      }
    }
    void boot();
  }, [t]);

  async function moveDeal(deal: Deal, stage: Stage) {
    if (deal.stage_id === stage.id) return;
    const previous = deals;
    setDeals((current) =>
      current.map((item) =>
        item.id === deal.id ? { ...item, stage_id: stage.id, probability: stage.probability } : item,
      ),
    );
    try {
      const updated = await updateDeal(deal.id, {
        ...toInput(deal),
        stage_id: stage.id,
        probability: stage.probability,
      });
      setDeals((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setError("");
    } catch (err) {
      setDeals(previous);
      setError(err instanceof Error ? err.message : t("deals.moveError"));
    }
  }

  function onDragStart(event: DragEvent<HTMLDivElement>, deal: Deal) {
    setDraggingId(deal.id);
    event.dataTransfer.setData("text/plain", deal.id);
    event.dataTransfer.effectAllowed = "move";
  }

  function onDrop(event: DragEvent<HTMLDivElement>, stage: Stage) {
    event.preventDefault();
    setDragOverStage(null);
    const id = draggingId ?? event.dataTransfer.getData("text/plain");
    setDraggingId(null);
    if (!id) return;
    const deal = deals.find((item) => item.id === id);
    if (deal) void moveDeal(deal, stage);
  }

  function startCreate() {
    setForm({ ...emptyForm, currency: "PHP", stage_id: stages[0]?.id ?? "" });
    setShowForm(true);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError(t("deals.nameRequired"));
      return;
    }
    const stage = stages.find((item) => item.id === form.stage_id);
    const amount = Number.parseFloat(form.amount);
    const input: DealInput = {
      name: form.name.trim(),
      company_id: form.company_id || null,
      contact_id: null,
      pipeline_id: pipelineId || null,
      stage_id: stage?.id ?? null,
      amount: Number.isFinite(amount) ? amount : 0,
      currency: form.currency,
      probability: stage?.probability ?? 0,
      expected_close_date: form.expected_close_date ? `${form.expected_close_date}T00:00:00Z` : null,
      owner_id: null,
      status: "open",
      lost_reason: null,
    };
    setSaving(true);
    try {
      const created = await createDeal(input);
      setDeals((current) => [...current, created]);
      setShowForm(false);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("deals.createError"));
    } finally {
      setSaving(false);
    }
  }

  async function removeDeal(deal: Deal) {
    if (!window.confirm(t("deals.confirmDelete", { name: deal.name }))) return;
    try {
      await deleteDeal(deal.id);
      setDeals((current) => current.filter((item) => item.id !== deal.id));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("deals.deleteError"));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--subtle)]">{t("deals.eyebrow")}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("deals.title")}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {loading ? t("common.loading") : t("deals.count", { count: pipelineDeals.length })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <select
              aria-label={t("deals.pipeline")}
              className="h-9 min-w-[190px] appearance-none rounded-md border border-[var(--border)] bg-[var(--surface)] py-2 pl-3 pr-9 text-[13px] font-medium text-[var(--foreground)] outline-none transition hover:border-[var(--border-hover)] focus:border-[var(--border-hover)]"
              value={pipelineId}
              onChange={(event) => {
                const nextId = event.target.value;
                setPipelineId(nextId);
                const nextStages = pipelines.find((pipeline) => pipeline.id === nextId)?.stages ?? [];
                setForm((current) => ({ ...current, stage_id: nextStages[0]?.id ?? "" }));
              }}
            >
              {pipelines.map((pipeline) => (
                <option key={pipeline.id} value={pipeline.id}>
                  {pipeline.name}
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
          <button type="button" onClick={startCreate} className={`${primaryButtonClass} h-9`} disabled={!pipelineId}>{t("deals.new")}</button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 transition hover:border-[var(--border-strong)]">
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--subtle)]">{t("deals.openDeals")}</p>
          <p className="mt-1.5 text-lg font-semibold tracking-tight text-[var(--foreground)]">
            {pipelineDeals.filter((d) => d.status === "open").length}
          </p>
        </div>
        {totals.length > 0 ? (
          totals.slice(0, 2).map(([currency, total]) => (
            <div key={currency} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 transition hover:border-[var(--border-strong)]">
              <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--subtle)]">{t("deals.openValueCurrency", { currency })}</p>
              <p className="mt-1.5 text-lg font-semibold tracking-tight text-[var(--foreground)]">{formatMoney(total, currency)}</p>
            </div>
          ))
        ) : (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 transition hover:border-[var(--border-strong)]">
            <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--subtle)]">{t("deals.openValue")}</p>
            <p className="mt-1.5 text-lg font-semibold tracking-tight text-[var(--foreground)]">-</p>
          </div>
        )}
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 transition hover:border-[var(--border-strong)]">
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--subtle)]">{t("deals.stages")}</p>
          <p className="mt-1.5 text-lg font-semibold tracking-tight text-[var(--foreground)]">{stages.length}</p>
        </div>
      </div>

      {error ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)]">{error}</p>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--foreground)]">{t("deals.new")}</p>
              <p className="mt-1 text-[12px] text-[var(--muted)]">{t("deals.formSubtitle")}</p>
            </div>
            <button type="button" onClick={() => setShowForm(false)} className="text-[13px] text-[var(--muted)] transition hover:text-[var(--foreground)]">{t("common.close")}</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="deal-name">{t("common.name")}</label>
              <input id="deal-name" className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required placeholder={t("deals.namePlaceholder")} />
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-company">{t("common.company")}</label>
              <select id="deal-company" className={inputClass} value={form.company_id} onChange={(event) => setForm({ ...form, company_id: event.target.value })}>
                <option value="">{t("deals.noCompany")}</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-stage">{t("deals.stage")}</label>
              <select id="deal-stage" className={inputClass} value={form.stage_id} onChange={(event) => setForm({ ...form, stage_id: event.target.value })}>
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>{stage.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-amount">{t("deals.amount")}</label>
              <input id="deal-amount" type="number" min="0" step="0.01" className={inputClass} value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="0.00" />
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-currency">{t("deals.currency")}</label>
              <select id="deal-currency" className={inputClass} value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })}>
                <option value="PHP">PHP</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-close">{t("deals.expectedClose")}</label>
              <input id="deal-close" type="date" className={inputClass} value={form.expected_close_date} onChange={(event) => setForm({ ...form, expected_close_date: event.target.value })} />
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              {saving ? t("common.saving") : t("deals.create")}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className={secondaryButtonClass}>{t("common.cancel")}</button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[980px] grid-cols-5 gap-3">
          {stages.map((stage) => {
            const stageDeals = pipelineDeals.filter((deal) => deal.stage_id === stage.id);
            const stageValue = new Map<string, number>();
            for (const d of stageDeals) {
              stageValue.set(d.currency, (stageValue.get(d.currency) ?? 0) + Number(d.amount));
            }
            const isOver = dragOverStage === stage.id;
            return (
              <div
                key={stage.id}
                onDragOver={(event) => { event.preventDefault(); setDragOverStage(stage.id); }}
                onDragLeave={() => setDragOverStage((cur) => (cur === stage.id ? null : cur))}
                onDrop={(event) => onDrop(event, stage)}
                className={`flex min-h-[420px] flex-col rounded-lg border bg-[var(--surface-subtle)] transition-colors ${
                  isOver ? "border-[var(--border-hover)] bg-[var(--surface-subtle)]" : "border-[var(--border)]"
                }`}
              >
                <div className="border-b border-[var(--border)] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <p className="truncate text-[12px] font-semibold text-[var(--foreground)]">{stage.name}</p>
                      <span className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                        {stageDeals.length}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10px] text-[var(--subtle)]">{stage.probability}%</span>
                  </div>
                  <div className="mt-1.5 flex min-h-[16px] flex-wrap gap-x-2 gap-y-0.5">
                    {Array.from(stageValue.entries()).map(([currency, value]) => (
                      <span key={currency} className="text-[10px] text-[var(--subtle)]">
                        {formatMoney(value, currency)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-2.5">
                  {stageDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(event) => onDragStart(event, deal)}
                      onDragEnd={() => { setDraggingId(null); setDragOverStage(null); }}
                      className={`group cursor-grab rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-sm)] transition-all duration-150 hover:-translate-y-[1px] hover:border-[var(--border-hover)] hover:shadow-[var(--shadow-md)] active:cursor-grabbing ${
                        draggingId === deal.id ? "opacity-50" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate text-[13px] font-medium text-[var(--foreground)]">{deal.name}</p>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-[var(--subtle)]">
                        {deal.company_id ? companyNames.get(deal.company_id) ?? t("deals.unknownCompany") : t("deals.noCompany")}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-[var(--foreground)]">
                          {formatMoney(Number(deal.amount), deal.currency)}
                        </p>
                        <span className="text-[10px] text-[var(--subtle)]">{deal.expected_close_date ? new Date(deal.expected_close_date).toLocaleDateString() : ""}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--muted)] ring-1 ring-[var(--border)]">{deal.probability}%</span>
                        <button
                          type="button"
                          onClick={() => removeDeal(deal)}
                          className="text-[11px] font-medium text-[var(--danger)] opacity-0 transition hover:text-[var(--danger-hover)] group-hover:opacity-100"
                        >{t("common.delete")}</button>
                      </div>
                    </div>
                  ))}
                  {stageDeals.length === 0 ? (
                    <div className={`flex flex-1 items-center justify-center rounded-md border border-dashed px-3 py-8 text-center text-[11px] transition ${
                      isOver ? "border-[var(--border-hover)] bg-[var(--surface)] text-[var(--foreground-secondary)]" : "border-[var(--border-strong)] text-[var(--placeholder)]"
                    }`}>{t("deals.dropHere")}</div>
                  ) : null}
                </div>
              </div>
            );
          })}
          {!loading && stages.length === 0 ? (
            <div className="col-span-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-sm text-[var(--muted)]">{t("deals.noStages")}</div>
          ) : null}
        </div>
      </div>
    </div>
  );
}