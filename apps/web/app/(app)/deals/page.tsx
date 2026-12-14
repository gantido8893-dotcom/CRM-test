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

export default function DealsPage() { return <Suspense><DealsPageInner /></Suspense>; }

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
        const initial =
          pipelineData.find((pipeline) => pipeline.is_default) ?? pipelineData[0];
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
        item.id === deal.id
          ? { ...item, stage_id: stage.id, probability: stage.probability }
          : item,
      ),
    );
    try {
      const updated = await updateDeal(deal.id, {
        ...toInput(deal),
        stage_id: stage.id,
        probability: stage.probability,
      });
      setDeals((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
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
    const id = draggingId ?? event.dataTransfer.getData("text/plain");
    setDraggingId(null);
    if (!id) return;
    const deal = deals.find((item) => item.id === id);
    if (deal) void moveDeal(deal, stage);
  }

  function startCreate() {
    setForm({
      ...emptyForm,
      currency: "PHP",
      stage_id: stages[0]?.id ?? "",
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
      expected_close_date: form.expected_close_date
        ? `${form.expected_close_date}T00:00:00Z`
        : null,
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
    <div className="mx-auto max-w-[1400px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Deals</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {loading
              ? "Loading..."
              : `${pipelineDeals.length} deals in this pipeline`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className={`${inputClass} w-auto`}
            value={pipelineId}
            onChange={(event) => {
              const nextId = event.target.value;
              setPipelineId(nextId);
              const nextStages =
                pipelines.find((pipeline) => pipeline.id === nextId)?.stages ??
                [];
              setForm((current) => ({
                ...current,
                stage_id: nextStages[0]?.id ?? "",
              }));
            }}
          >
            {pipelines.map((pipeline) => (
              <option key={pipeline.id} value={pipeline.id}>
                {pipeline.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={startCreate}
            className={primaryButtonClass}
            disabled={!pipelineId}
          >
            New deal
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      {totals.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {totals.map(([currency, total]) => (
            <span
              key={currency}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-950"
            >
              Open {currency}: {formatMoney(total, currency)}
            </span>
          ))}
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={submit} className={`mt-4 ${cardClass} p-4`}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="deal-name">
                Name
              </label>
              <input
                id="deal-name"
                className={inputClass}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-company">
                Company
              </label>
              <select
                id="deal-company"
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
            <div>
              <label className={labelClass} htmlFor="deal-stage">
                Stage
              </label>
              <select
                id="deal-stage"
                className={inputClass}
                value={form.stage_id}
                onChange={(event) =>
                  setForm({ ...form, stage_id: event.target.value })
                }
              >
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-amount">
                Amount
              </label>
              <input
                id="deal-amount"
                type="number"
                min="0"
                step="0.01"
                className={inputClass}
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-currency">
                Currency
              </label>
              <select
                id="deal-currency"
                className={inputClass}
                value={form.currency}
                onChange={(event) =>
                  setForm({ ...form, currency: event.target.value })
                }
              >
                <option value="PHP">PHP</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="deal-close">
                Expected close
              </label>
              <input
                id="deal-close"
                type="date"
                className={inputClass}
                value={form.expected_close_date}
                onChange={(event) =>
                  setForm({ ...form, expected_close_date: event.target.value })
                }
              />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              {saving ? "Saving..." : "Create deal"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4 flex gap-3 overflow-x-auto pb-4">
        {stages.map((stage) => {
          const stageDeals = pipelineDeals.filter(
            (deal) => deal.stage_id === stage.id,
          );
          return (
            <div
              key={stage.id}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDrop(event, stage)}
              className={`${cardClass} flex w-64 shrink-0 flex-col p-3`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{stage.name}</p>
                <span className="text-xs text-zinc-500">
                  {stageDeals.length}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">{stage.probability}%</p>
              <div className="mt-3 flex-1 space-y-2">
                {stageDeals.map((deal) => (
                  <div
                    key={deal.id}
                    draggable
                    onDragStart={(event) => onDragStart(event, deal)}
                    onDragEnd={() => setDraggingId(null)}
                    className={`cursor-grab rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm active:cursor-grabbing dark:border-zinc-800 dark:bg-zinc-900 ${
                      draggingId === deal.id ? "opacity-50" : ""
                    }`}
                  >
                    <p className="font-medium">{deal.name}</p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {deal.company_id
                        ? companyNames.get(deal.company_id) ?? "Unknown"
                        : "No company"}
                    </p>
                    <p className="mt-2 text-sm font-semibold">
                      {formatMoney(Number(deal.amount), deal.currency)}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
                      <span>{deal.probability}%</span>
                      <button
                        type="button"
                        onClick={() => removeDeal(deal)}
                        className={dangerButtonClass}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
                {stageDeals.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-6 text-center text-xs text-zinc-400 dark:border-zinc-800">
                    Drop deals here
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
        {!loading && stages.length === 0 ? (
          <p className="text-sm text-zinc-500">No pipeline stages found.</p>
        ) : null}
      </div>
    </div>
  );
}
