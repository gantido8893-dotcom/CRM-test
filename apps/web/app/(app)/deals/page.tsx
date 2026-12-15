"use client";

import { Suspense, useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import {
  cardClass,
  dangerButtonClass,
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
        setError(err instanceof Error ? err.message : "Failed to load deals");
      } finally {
        setLoading(false);
      }
    }
    void boot();
  }, []);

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
      setError(err instanceof Error ? err.message : "Failed to move deal");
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
      setError("Name is required");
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
      setError(err instanceof Error ? err.message : "Failed to create deal");
    } finally {
      setSaving(false);
    }
  }

  async function removeDeal(deal: Deal) {
    if (!window.confirm(`Delete ${deal.name}?`)) return;
    try {
      await deleteDeal(deal.id);
      setDeals((current) => current.filter((item) => item.id !== deal.id));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete deal");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#888]">Pipeline</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#171717]">Deals</h1>
          <p className="mt-1 text-sm text-[#666]">
            {loading ? "Loading..." : `${pipelineDeals.length} deals in this pipeline`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={`${inputClass} h-9 w-auto min-w-[180px]`}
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
          <button type="button" onClick={startCreate} className={primaryButtonClass} disabled={!pipelineId}>
            New deal
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#eaeaea] bg-white px-4 py-3 transition hover:border-[#d4d4d4] hover:shadow-[0_4px_14px_rgba(0,0,0,0.03)]">
          <p className="text-[12px] text-[#666]">Open deals</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-[#171717]">
            {pipelineDeals.filter((d) => d.status === "open").length}
          </p>
        </div>
        {totals.length > 0 ? (
          totals.map(([currency, total]) => (
            <div
              key={currency}
              className="rounded-xl border border-[#eaeaea] bg-white px-4 py-3 transition hover:border-[#d4d4d4] hover:shadow-[0_4px_14px_rgba(0,0,0,0.03)]"
            >
              <p className="text-[12px] text-[#666]">Open value ({currency})</p>
              <p className="mt-1 text-xl font-semibold tracking-tight text-[#171717]">
                {formatMoney(total, currency)}
              </p>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-[#eaeaea] bg-white px-4 py-3">
            <p className="text-[12px] text-[#666]">Open value</p>
            <p className="mt-1 text-xl font-semibold tracking-tight text-[#171717]">�</p>
          </div>
        )}
        <div className="rounded-xl border border-[#eaeaea] bg-white px-4 py-3 transition hover:border-[#d4d4d4] hover:shadow-[0_4px_14px_rgba(0,0,0,0.03)]">
          <p className="text-[12px] text-[#666]">Stages</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-[#171717]">{stages.length}</p>
        </div>
      </div>

      {error ? (
        <p className="rounded-md border border-[#fee] bg-[#fff5f5] px-3 py-2 text-sm text-[#c00]">{error}</p>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`${cardClass} p-5`}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[#171717]">New deal</p>
              <p className="mt-1 text-[12px] text-[#666]">Add an opportunity to the pipeline.</p>
            </div>
            <button type="button" onClick={() => setShowForm(false)} className="text-[13px] text-[#666] hover:text-[#171717]">
              Close
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="deal-name">Name</label>
              <input id="deal-name" className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required placeholder="e.g. Website redesign" />
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-company">Company</label>
              <select id="deal-company" className={inputClass} value={form.company_id} onChange={(event) => setForm({ ...form, company_id: event.target.value })}>
                <option value="">No company</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-stage">Stage</label>
              <select id="deal-stage" className={inputClass} value={form.stage_id} onChange={(event) => setForm({ ...form, stage_id: event.target.value })}>
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>{stage.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-amount">Amount</label>
              <input id="deal-amount" type="number" min="0" step="0.01" className={inputClass} value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="0.00" />
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-currency">Currency</label>
              <select id="deal-currency" className={inputClass} value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })}>
                <option value="PHP">PHP</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-close">Expected close</label>
              <input id="deal-close" type="date" className={inputClass} value={form.expected_close_date} onChange={(event) => setForm({ ...form, expected_close_date: event.target.value })} />
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              {saving ? "Saving..." : "Create deal"}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className={secondaryButtonClass}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="min-h-0 flex-1">
        <div className="grid auto-cols-fr grid-flow-col gap-3 overflow-x-auto pb-2">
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
                className={`flex min-h-[58vh] min-w-[280px] flex-col rounded-xl border bg-[#fcfcfc] transition-colors ${
                  isOver ? "border-[#171717] bg-[#f7f7f7]" : "border-[#eaeaea]"
                }`}
              >
                <div className="border-b border-[#eaeaea] px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-semibold text-[#171717]">{stage.name}</p>
                      <span className="rounded-full bg-[#f0f0f0] px-2 py-0.5 text-[11px] font-medium text-[#666]">
                        {stageDeals.length}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#888]">{stage.probability}%</span>
                  </div>
                  <div className="mt-2 flex min-h-[18px] flex-wrap gap-x-3 gap-y-1">
                    {Array.from(stageValue.entries()).map(([currency, value]) => (
                      <span key={currency} className="text-[11px] text-[#666]">
                        {formatMoney(value, currency)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3">
                  {stageDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(event) => onDragStart(event, deal)}
                      onDragEnd={() => { setDraggingId(null); setDragOverStage(null); }}
                      className={`group cursor-grab rounded-lg border border-[#eaeaea] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-150 hover:-translate-y-[1px] hover:border-[#cfcfcf] hover:shadow-[0_8px_20px_rgba(0,0,0,0.05)] active:cursor-grabbing ${
                        draggingId === deal.id ? "opacity-50" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-medium leading-5 text-[#171717]">{deal.name}</p>
                        <span className="rounded bg-[#fafafa] px-1.5 py-0.5 text-[10px] font-medium text-[#666] ring-1 ring-[#efefef]">
                          {deal.probability}%
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-[12px] text-[#666]">
                        {deal.company_id ? companyNames.get(deal.company_id) ?? "Unknown company" : "No company"}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-[#171717]">
                          {formatMoney(Number(deal.amount), deal.currency)}
                        </p>
                        <p className="text-[11px] text-[#888]">{deal.status}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[#f0f0f0] pt-2.5">
                        <span className="text-[11px] text-[#888]">
                          {deal.expected_close_date ? new Date(deal.expected_close_date).toLocaleDateString() : "No close date"}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeDeal(deal)}
                          className={`${dangerButtonClass} opacity-0 transition group-hover:opacity-100`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {stageDeals.length === 0 ? (
                    <div className={`flex flex-1 items-center justify-center rounded-lg border border-dashed px-3 py-10 text-center text-[12px] transition ${
                      isOver ? "border-[#999] bg-white text-[#444]" : "border-[#ddd] text-[#888]"
                    }`}>
                      Drop deals here
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
          {!loading && stages.length === 0 ? (
            <div className="rounded-xl border border-[#eaeaea] bg-white p-8 text-sm text-[#666]">No pipeline stages found.</div>
          ) : null}
        </div>
      </div>
    </div>
  );
}