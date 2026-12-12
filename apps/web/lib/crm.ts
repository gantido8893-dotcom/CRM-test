import { apiFetch } from "@/lib/api";

export type Company = {
  id: string;
  organization_id: string;
  name: string;
  domain: string | null;
  industry: string | null;
  size: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CompanyInput = {
  name: string;
  domain: string | null;
  industry: string | null;
  size: string | null;
  owner_id?: string | null;
};

export type Contact = {
  id: string;
  organization_id: string;
  company_id: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ContactInput = {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  company_id: string | null;
  owner_id?: string | null;
};

export type Stage = {
  id: string;
  pipeline_id: string;
  name: string;
  position: number;
  probability: number;
};

export type Pipeline = {
  id: string;
  organization_id: string;
  name: string;
  is_default: boolean;
  stages: Stage[];
};

export type Deal = {
  id: string;
  organization_id: string;
  company_id: string | null;
  contact_id: string | null;
  pipeline_id: string | null;
  stage_id: string | null;
  name: string;
  amount: number;
  currency: string;
  probability: number;
  expected_close_date: string | null;
  owner_id: string | null;
  status: string;
  closed_at: string | null;
  lost_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type DealInput = {
  name: string;
  company_id: string | null;
  contact_id: string | null;
  pipeline_id: string | null;
  stage_id: string | null;
  amount: number;
  currency: string;
  probability: number;
  expected_close_date: string | null;
  owner_id: string | null;
  status: string;
  lost_reason: string | null;
};

export type Activity = {
  id: string;
  organization_id: string;
  type: string;
  subject: string;
  body: string | null;
  due_at: string | null;
  completed_at: string | null;
  related_type: string | null;
  related_id: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ActivityInput = {
  type: string;
  subject: string;
  body: string | null;
  due_at: string | null;
  completed_at: string | null;
  related_type: string | null;
  related_id: string | null;
  owner_id?: string | null;
};

function qs(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export async function listCompanies(query = ""): Promise<Company[]> {
  const res = await apiFetch<{ data: Company[] }>(
    `/companies${qs({ q: query, limit: "200" })}`,
  );
  return res.data;
}

export async function createCompany(input: CompanyInput): Promise<Company> {
  const res = await apiFetch<{ data: Company }>("/companies", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateCompany(
  id: string,
  input: CompanyInput,
): Promise<Company> {
  const res = await apiFetch<{ data: Company }>(`/companies/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteCompany(id: string): Promise<void> {
  await apiFetch<void>(`/companies/${id}`, { method: "DELETE" });
}

export async function listContacts(
  query = "",
  companyID = "",
): Promise<Contact[]> {
  const res = await apiFetch<{ data: Contact[] }>(
    `/contacts${qs({ q: query, company_id: companyID, limit: "200" })}`,
  );
  return res.data;
}

export async function createContact(input: ContactInput): Promise<Contact> {
  const res = await apiFetch<{ data: Contact }>("/contacts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateContact(
  id: string,
  input: ContactInput,
): Promise<Contact> {
  const res = await apiFetch<{ data: Contact }>(`/contacts/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteContact(id: string): Promise<void> {
  await apiFetch<void>(`/contacts/${id}`, { method: "DELETE" });
}

export async function listPipelines(): Promise<Pipeline[]> {
  const res = await apiFetch<{ data: Pipeline[] }>("/pipelines");
  return res.data;
}

export async function listDeals(): Promise<Deal[]> {
  const res = await apiFetch<{ data: Deal[] }>("/deals?limit=200");
  return res.data;
}

export async function createDeal(input: DealInput): Promise<Deal> {
  const res = await apiFetch<{ data: Deal }>("/deals", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateDeal(
  id: string,
  input: DealInput,
): Promise<Deal> {
  const res = await apiFetch<{ data: Deal }>(`/deals/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteDeal(id: string): Promise<void> {
  await apiFetch<void>(`/deals/${id}`, { method: "DELETE" });
}

export async function listActivities(): Promise<Activity[]> {
  const res = await apiFetch<{ data: Activity[] }>("/activities?limit=200");
  return res.data;
}

export async function createActivity(input: ActivityInput): Promise<Activity> {
  const res = await apiFetch<{ data: Activity }>("/activities", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateActivity(
  id: string,
  input: ActivityInput,
): Promise<Activity> {
  const res = await apiFetch<{ data: Activity }>(`/activities/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteActivity(id: string): Promise<void> {
  await apiFetch<void>(`/activities/${id}`, { method: "DELETE" });
}
export type EmailTemplate = {
  id: string;
  organization_id: string;
  name: string;
  subject: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export type EmailTemplateInput = {
  name: string;
  subject: string;
  body: string;
};

export type AutomationRule = {
  id: string;
  organization_id: string;
  name: string;
  enabled: boolean;
  trigger_type: string;
  trigger_config: Record<string, unknown>;
  conditions: unknown[];
  actions: unknown[];
  created_at: string;
  updated_at: string;
};

export type AutomationRuleInput = {
  name: string;
  enabled: boolean;
  trigger_type: string;
  trigger_config: Record<string, unknown>;
  conditions: unknown[];
  actions: unknown[];
};

export type AutomationRun = {
  id: number;
  organization_id: string;
  rule_id: string | null;
  event_id: number | null;
  status: string;
  idempotency_key: string | null;
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export async function listEmailTemplates(): Promise<EmailTemplate[]> {
  const res = await apiFetch<{ data: EmailTemplate[] }>("/email-templates");
  return res.data;
}

export async function createEmailTemplate(input: EmailTemplateInput): Promise<EmailTemplate> {
  const res = await apiFetch<{ data: EmailTemplate }>("/email-templates", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateEmailTemplate(id: string, input: EmailTemplateInput): Promise<EmailTemplate> {
  const res = await apiFetch<{ data: EmailTemplate }>(`/email-templates/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteEmailTemplate(id: string): Promise<void> {
  await apiFetch<void>(`/email-templates/${id}`, { method: "DELETE" });
}

export async function listAutomationRules(): Promise<AutomationRule[]> {
  const res = await apiFetch<{ data: AutomationRule[] }>("/automations/rules");
  return res.data;
}

export async function createAutomationRule(input: AutomationRuleInput): Promise<AutomationRule> {
  const res = await apiFetch<{ data: AutomationRule }>("/automations/rules", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateAutomationRule(id: string, input: AutomationRuleInput): Promise<AutomationRule> {
  const res = await apiFetch<{ data: AutomationRule }>(`/automations/rules/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteAutomationRule(id: string): Promise<void> {
  await apiFetch<void>(`/automations/rules/${id}`, { method: "DELETE" });
}

export async function listAutomationRuns(): Promise<AutomationRun[]> {
  const res = await apiFetch<{ data: AutomationRun[] }>("/automations/runs");
  return res.data;
}

export type EmailAccount = {
  id: string;
  organization_id: string;
  provider: string;
  email: string;
  display_name: string | null;
  token_expires_at: string | null;
  scope: string | null;
  sync_cursor: Record<string, unknown>;
  status: string;
  last_synced_at: string | null;
  last_error: string | null;
  has_refresh_token: boolean;
  created_at: string;
  updated_at: string;
};

export type EmailAccountsResponse = {
  data: EmailAccount[];
  providers: { gmail: boolean; microsoft: boolean };
  encryption_ready: boolean;
};

export type EmailThread = {
  id: string;
  organization_id: string;
  account_id: string;
  provider_thread_id: string;
  subject: string | null;
  snippet: string | null;
  latest_message_at: string | null;
  message_count: number;
  contact_id: string | null;
  company_id: string | null;
  deal_id: string | null;
  linked_manually: boolean;
  contact_name?: string | null;
  company_name?: string | null;
  created_at: string;
  updated_at: string;
};

export type EmailMessage = {
  id: string;
  organization_id: string;
  account_id: string;
  thread_id: string;
  provider_message_id: string;
  direction: "inbound" | "outbound";
  from_email: string | null;
  from_name: string | null;
  to_emails: string[];
  cc_emails: string[];
  subject: string | null;
  snippet: string | null;
  body_text: string | null;
  body_html: string | null;
  sent_at: string | null;
  contact_id: string | null;
  created_at: string;
};

export type EmailThreadDetail = {
  thread: EmailThread;
  messages: EmailMessage[];
};

export type LinkInput = {
  contact_id?: string | null;
  company_id?: string | null;
  deal_id?: string | null;
};

export async function listEmailAccounts(): Promise<EmailAccountsResponse> {
  return apiFetch<EmailAccountsResponse>("/integrations/email/accounts");
}

export async function startEmailOAuth(provider: string): Promise<string> {
  const res = await apiFetch<{ data: { auth_url: string } }>(
    `/integrations/email/${provider}/start`,
  );
  return res.data.auth_url;
}

export async function disconnectEmailAccount(id: string): Promise<void> {
  await apiFetch<void>(`/integrations/email/accounts/${id}`, {
    method: "DELETE",
  });
}

export async function syncEmailAccount(id: string): Promise<number> {
  const res = await apiFetch<{ data: { messages_synced: number } }>(
    `/integrations/email/accounts/${id}/sync`,
    { method: "POST" },
  );
  return res.data.messages_synced;
}

export async function listEmailThreads(contactId?: string): Promise<EmailThread[]> {
  const query = contactId ? `?contact_id=${encodeURIComponent(contactId)}&limit=100` : "?limit=100";
  const res = await apiFetch<{ data: EmailThread[] }>(`/emails/threads${query}`);
  return res.data;
}

export async function getEmailThread(id: string): Promise<EmailThreadDetail> {
  const res = await apiFetch<{ data: EmailThreadDetail }>(`/emails/threads/${id}`);
  return res.data;
}

export async function linkEmailThread(
  id: string,
  input: LinkInput,
): Promise<EmailThread> {
  const res = await apiFetch<{ data: EmailThread }>(`/emails/threads/${id}/link`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}
