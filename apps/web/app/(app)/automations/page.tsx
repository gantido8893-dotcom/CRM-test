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
        setError(err instanceof Error ? err.message : "Failed to load automations");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
      setError(err instanceof Error ? err.message : "Failed to save template");
    } finally {
      setSaving(false);
    }
  }

  async function saveRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ruleForm.name.trim()) {
      setError("Rule name is required");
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
      setError(err instanceof Error ? err.message : "Failed to save rule");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">Automations</h1>
        <p className="mt-1 text-sm text-[#666]">
          {loading ? "Loading..." : `${rules.length} rules, ${templates.length} templates`}
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-[#fee] bg-[#fff5f5] px-3 py-2 text-sm text-[#c00] ">
          {error}
        </p>
      ) : null}

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">Automation rules</h2>
        <form onSubmit={saveRule} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={labelClass} htmlFor="rule-name">Name</label>
            <input
              id="rule-name"
              className={inputClass}
              value={ruleForm.name}
              onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="rule-trigger">Trigger</label>
            <select
              id="rule-trigger"
              className={inputClass}
              value={ruleForm.trigger_type}
              onChange={(e) => setRuleForm({ ...ruleForm, trigger_type: e.target.value })}
            >
              <option value="insert.deals">Deal created</option>
              <option value="update.deals">Deal updated</option>
              <option value="insert.activities">Activity created</option>
              <option value="update.activities">Activity updated</option>
              <option value="insert.companies">Company created</option>
              <option value="insert.contacts">Contact created</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="rule-action">Action</label>
            <select
              id="rule-action"
              className={inputClass}
              value={ruleForm.action_type}
              onChange={(e) => setRuleForm({ ...ruleForm, action_type: e.target.value })}
            >
              <option value="send_email">Send email</option>
              <option value="create_activity">Create task</option>
            </select>
          </div>
          {ruleForm.action_type === "send_email" ? (
            <div>
              <label className={labelClass} htmlFor="rule-to">To</label>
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
            <label className={labelClass} htmlFor="rule-subject">Subject</label>
            <input
              id="rule-subject"
              className={inputClass}
              value={ruleForm.action_subject}
              onChange={(e) => setRuleForm({ ...ruleForm, action_subject: e.target.value })}
            />
          </div>
          {ruleForm.action_type === "send_email" ? (
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="rule-body">Body</label>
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
              />
              Enabled
            </label>
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              {saving ? "Saving..." : ruleForm.id ? "Save" : "Add rule"}
            </button>
            {ruleForm.id ? (
              <button
                type="button"
                onClick={() => setRuleForm(emptyRule)}
                className={secondaryButtonClass}
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#eaeaea] bg-[#fafafa] text-[11px] uppercase tracking-[0.06em] text-[#888]">
              <tr>
                <th className="px-2 py-2">Name</th>
                <th className="px-2 py-2">Trigger</th>
                <th className="px-2 py-2">Enabled</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="border-b border-[#f0f0f0]">
                  <td className="px-2 py-2">{rule.name}</td>
                  <td className="px-2 py-2 text-[#666]">{rule.trigger_type}</td>
                  <td className="px-2 py-2 text-[#666]">{rule.enabled ? "Yes" : "No"}</td>
                  <td className="px-2 py-2 text-right">
                    <button
                      type="button"
                      className="mr-3 text-[13px] font-medium text-[#666] transition hover:text-[#171717]"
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
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={dangerButtonClass}
                      onClick={async () => {
                        await deleteAutomationRule(rule.id);
                        await refresh();
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && rules.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-2 py-6 text-center text-[#666]">No rules yet.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">Email templates</h2>
        <form onSubmit={saveTemplate} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="template-name">Name</label>
            <input
              id="template-name"
              className={inputClass}
              value={templateForm.name}
              onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="template-subject">Subject</label>
            <input
              id="template-subject"
              className={inputClass}
              value={templateForm.subject}
              onChange={(e) => setTemplateForm({ ...templateForm, subject: e.target.value })}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="template-body">Body</label>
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
              {templateForm.id ? "Save" : "Add template"}
            </button>
            {templateForm.id ? (
              <button type="button" onClick={() => setTemplateForm(emptyTemplate)} className={secondaryButtonClass}>
                Cancel
              </button>
            ) : null}
          </div>
        </form>

        <div className="mt-4 space-y-2">
          {templates.map((template) => (
            <div key={template.id} className="flex items-center justify-between rounded-lg border border-[#eaeaea] p-3">
              <div>
                <p className="font-medium">{template.name}</p>
                <p className="text-sm text-[#666]">{template.subject}</p>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="text-[13px] font-medium text-[#666] transition hover:text-[#171717]"
                  onClick={() =>
                    setTemplateForm({
                      id: template.id,
                      name: template.name,
                      subject: template.subject,
                      body: template.body,
                    })
                  }
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  onClick={async () => {
                    await deleteEmailTemplate(template.id);
                    await refresh();
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!loading && templates.length === 0 ? <p className="text-sm text-[#666]">No templates yet.</p> : null}
        </div>
      </section>

      <section className={`${cardClass} p-4`}>
        <h2 className="text-lg font-medium">Recent runs</h2>
        <div className="mt-3 space-y-2">
          {runs.map((run) => (
            <div key={run.id} className="rounded-lg border border-[#eaeaea] p-3 text-sm">
              <div className="flex justify-between">
                <span className="font-medium">Run #{run.id}</span>
                <span className="text-[#666]">{run.status}</span>
              </div>
              <p className="mt-1 text-xs text-[#666]">{formatDate(run.created_at)}</p>
            </div>
          ))}
          {!loading && runs.length === 0 ? <p className="text-sm text-[#666]">No automation runs yet.</p> : null}
        </div>
      </section>
    </div>
  );
}
