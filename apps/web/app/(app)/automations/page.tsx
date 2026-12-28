"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  cardClass,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import {
  createAutomationRule,
  createEmailTemplate,
  deleteAutomationRule,
  deleteEmailTemplate,
  listAutomationRules,
  listAutomationRuns,
  listEmailTemplates,
  updateAutomationRule,
  updateEmailTemplate,
  type AutomationRule,
  type AutomationRuleInput,
  type AutomationRun,
  type EmailTemplate,
  type EmailTemplateInput,
} from "@/lib/crm";
import { formatDate } from "@/lib/format";
import { usePreferences } from "@/components/preferences";

type TemplateForm = { id: string | null; name: string; subject: string; body: string };
type RuleForm = {
  id: string | null;
  name: string;
  enabled: boolean;
  trigger_type: string;
  action_type: string;
  action_to: string;
  action_subject: string;
  action_body: string;
};

const emptyTemplate: TemplateForm = { id: null, name: "", subject: "", body: "" };
const emptyRule: RuleForm = {
  id: null,
  name: "",
  enabled: true,
  trigger_type: "insert.deals",
  action_type: "send_email",
  action_to: "",
  action_subject: "CRM notification",
  action_body: "",
};

export default function AutomationsPage() {
  const { t } = usePreferences();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [templateForm, setTemplateForm] = useState<TemplateForm>(emptyTemplate);
  const [ruleForm, setRuleForm] = useState<RuleForm>(emptyRule);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listEmailTemplates(), listAutomationRules(), listAutomationRuns()])
      .then(([t, r, runsData]) => {
        if (!active) return;
        setTemplates(t);
        setRules(r);
        setRuns(runsData);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t("automations.loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  async function refresh() {
    const [t, r, runsData] = await Promise.all([
      listEmailTemplates(),
      listAutomationRules(),
      listAutomationRuns(),
    ]);
    setTemplates(t);
    setRules(r);
    setRuns(runsData);
  }

  async function saveTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: EmailTemplateInput = {
      name: templateForm.name.trim(),
      subject: templateForm.subject.trim(),
      body: templateForm.body.trim(),
    };
    setSaving(true);
    try {
      if (templateForm.id) {
        await updateEmailTemplate(templateForm.id, input);
      } else {
        await createEmailTemplate(input);
      }
      setTemplateForm(emptyTemplate);
      setError("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("automations.saveTemplateError"));
    } finally {
      setSaving(false);
    }
  }

  async function saveRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ruleForm.name.trim()) {
      setError(t("automations.ruleNameRequired"));
      return;
    }
    const action: Record<string, unknown> = { type: ruleForm.action_type };
    if (ruleForm.action_type === "send_email") {
      action.to = ruleForm.action_to;
      action.subject = ruleForm.action_subject;
      action.body = ruleForm.action_body;
    } else {
      action.subject = ruleForm.action_subject || "Follow up";
      action.activity_type = "task";
    }
    const input: AutomationRuleInput = {
      name: ruleForm.name.trim(),
      enabled: ruleForm.enabled,
      trigger_type: ruleForm.trigger_type,
      trigger_config: {},
      conditions: [],
      actions: [action],
    };
    setSaving(true);
    try {
      if (ruleForm.id) {
        await updateAutomationRule(ruleForm.id, input);
      } else {
        await createAutomationRule(input);
      }
      setRuleForm(emptyRule);
      setError("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("automations.saveRuleError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">{t("automations.title")}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {loading ? t("common.loading") : t("automations.count", { count: rules.length, templates: templates.length })}
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)] ">
          {error}
        </p>
      ) : null}

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">{t("automations.rules")}</h2>
        <form onSubmit={saveRule} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelClass} htmlFor="rule-name">{t("common.name")}</label>
            <input
              id="rule-name"
              className={inputClass}
              value={ruleForm.name}
              onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="rule-trigger">{t("automations.trigger")}</label>
            <select
              id="rule-trigger"
              className={inputClass}
              value={ruleForm.trigger_type}
              onChange={(e) => setRuleForm({ ...ruleForm, trigger_type: e.target.value })}
            >
              <option value="insert.deals">{t("automations.dealCreated")}</option>
              <option value="update.deals">{t("automations.dealUpdated")}</option>
              <option value="insert.activities">{t("automations.activityCreated")}</option>
              <option value="update.activities">{t("automations.activityUpdated")}</option>
              <option value="insert.companies">{t("automations.companyCreated")}</option>
              <option value="insert.contacts">{t("automations.contactCreated")}</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="rule-action">{t("automations.action")}</label>
            <select
              id="rule-action"
              className={inputClass}
              value={ruleForm.action_type}
              onChange={(e) => setRuleForm({ ...ruleForm, action_type: e.target.value })}
            >
              <option value="send_email">{t("automations.sendEmail")}</option>
              <option value="create_activity">{t("automations.createTask")}</option>
            </select>
          </div>
          {ruleForm.action_type === "send_email" ? (
            <div>
              <label className={labelClass} htmlFor="rule-to">{t("automations.to")}</label>
              <input
                id="rule-to"
                className={inputClass}
                value={ruleForm.action_to}
                onChange={(e) => setRuleForm({ ...ruleForm, action_to: e.target.value })}
                placeholder="you@example.com"
              />
            </div>
          ) : null}
          <div>
            <label className={labelClass} htmlFor="rule-subject">{t("common.subject")}</label>
            <input
              id="rule-subject"
              className={inputClass}
              value={ruleForm.action_subject}
              onChange={(e) => setRuleForm({ ...ruleForm, action_subject: e.target.value })}
            />
          </div>
          {ruleForm.action_type === "send_email" ? (
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="rule-body">{t("common.body")}</label>
              <textarea
                id="rule-body"
                className={`${inputClass} min-h-20`}
                value={ruleForm.action_body}
                onChange={(e) => setRuleForm({ ...ruleForm, action_body: e.target.value })}
              />
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <label className="mb-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={ruleForm.enabled}
                onChange={(e) => setRuleForm({ ...ruleForm, enabled: e.target.checked })}
              />{t("automations.enabled")}</label>
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              {saving ? t("common.saving") : ruleForm.id ? t("common.save") : t("automations.addRule")}
            </button>
            {ruleForm.id ? (
              <button
                type="button"
                onClick={() => setRuleForm(emptyRule)}
                className={secondaryButtonClass}
              >{t("common.cancel")}</button>
            ) : null}
          </div>
        </form>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] uppercase tracking-[0.06em] text-[var(--subtle)]">
              <tr>
                <th className="px-2 py-2">{t("common.name")}</th>
                <th className="px-2 py-2">{t("automations.trigger")}</th>
                <th className="px-2 py-2">{t("automations.enabled")}</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="border-b border-[var(--border-subtle)]">
                  <td className="px-2 py-2">{rule.name}</td>
                  <td className="px-2 py-2 text-[var(--muted)]">{rule.trigger_type}</td>
                  <td className="px-2 py-2 text-[var(--muted)]">{rule.enabled ? t("common.yes") : t("common.no")}</td>
                  <td className="px-2 py-2 text-right">
                    <button
                      type="button"
                      className="mr-3 text-[13px] font-medium text-[var(--muted)] transition hover:text-[var(--foreground)]"
                      onClick={() =>
                        setRuleForm({
                          id: rule.id,
                          name: rule.name,
                          enabled: rule.enabled,
                          trigger_type: rule.trigger_type,
                          action_type: "send_email",
                          action_to: "",
                          action_subject: "CRM notification",
                          action_body: "",
                        })
                      }
                    >{t("common.edit")}</button>
                    <button
                      type="button"
                      className={dangerButtonClass}
                      onClick={async () => {
                        await deleteAutomationRule(rule.id);
                        await refresh();
                      }}
                    >{t("common.delete")}</button>
                  </td>
                </tr>
              ))}
              {!loading && rules.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-2 py-6 text-center text-[var(--muted)]">{t("automations.noRules")}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">{t("automations.templates")}</h2>
        <form onSubmit={saveTemplate} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="template-name">{t("common.name")}</label>
            <input
              id="template-name"
              className={inputClass}
              value={templateForm.name}
              onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="template-subject">{t("common.subject")}</label>
            <input
              id="template-subject"
              className={inputClass}
              value={templateForm.subject}
              onChange={(e) => setTemplateForm({ ...templateForm, subject: e.target.value })}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="template-body">{t("common.body")}</label>
            <textarea
              id="template-body"
              className={`${inputClass} min-h-24`}
              value={templateForm.body}
              onChange={(e) => setTemplateForm({ ...templateForm, body: e.target.value })}
              required
            />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              {templateForm.id ? t("common.save") : t("automations.addTemplate")}
            </button>
            {templateForm.id ? (
              <button type="button" onClick={() => setTemplateForm(emptyTemplate)} className={secondaryButtonClass}>{t("common.cancel")}</button>
            ) : null}
          </div>
        </form>

        <div className="mt-4 space-y-2">
          {templates.map((template) => (
            <div key={template.id} className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3">
              <div>
                <p className="font-medium">{template.name}</p>
                <p className="text-sm text-[var(--muted)]">{template.subject}</p>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="text-[13px] font-medium text-[var(--muted)] transition hover:text-[var(--foreground)]"
                  onClick={() =>
                    setTemplateForm({
                      id: template.id,
                      name: template.name,
                      subject: template.subject,
                      body: template.body,
                    })
                  }
                >{t("common.edit")}</button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  onClick={async () => {
                    await deleteEmailTemplate(template.id);
                    await refresh();
                  }}
                >{t("common.delete")}</button>
              </div>
            </div>
          ))}
          {!loading && templates.length === 0 ? <p className="text-sm text-[var(--muted)]">{t("automations.noTemplates")}</p> : null}
        </div>
      </section>

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">{t("automations.recentRuns")}</h2>
        <div className="mt-3 space-y-2">
          {runs.map((run) => (
            <div key={run.id} className="rounded-lg border border-[var(--border)] p-3 text-sm">
              <div className="flex justify-between">
                <span className="font-medium">{t("automations.runNumber", { id: run.id })}</span>
                <span className="text-[var(--muted)]">{run.status}</span>
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(run.created_at)}</p>
            </div>
          ))}
          {!loading && runs.length === 0 ? <p className="text-sm text-[var(--muted)]">{t("automations.noRuns")}</p> : null}
        </div>
      </section>
    </div>
  );
}
