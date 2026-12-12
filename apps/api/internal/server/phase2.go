package server

import (
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"crm/api/internal/crm"
)

func normalizeTemplate(in *crm.EmailTemplateInput) string {
	in.Name = strings.TrimSpace(in.Name)
	in.Subject = strings.TrimSpace(in.Subject)
	in.Body = strings.TrimSpace(in.Body)
	if in.Name == "" {
		return "name is required"
	}
	if in.Subject == "" {
		return "subject is required"
	}
	if in.Body == "" {
		return "body is required"
	}
	return ""
}

func (s *Server) listEmailTemplates(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	items, err := s.store.ListEmailTemplates(r.Context(), s.orgID)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}

func (s *Server) createEmailTemplate(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.EmailTemplateInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeTemplate(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	item, err := s.store.CreateEmailTemplate(r.Context(), s.orgID, in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": item})
}

func (s *Server) updateEmailTemplate(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.EmailTemplateInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeTemplate(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	item, err := s.store.UpdateEmailTemplate(r.Context(), s.orgID, chi.URLParam(r, "id"), in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) deleteEmailTemplate(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	if err := s.store.DeleteEmailTemplate(r.Context(), s.orgID, chi.URLParam(r, "id")); err != nil {
		s.writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func normalizeRule(in *crm.AutomationRuleInput) string {
	in.Name = strings.TrimSpace(in.Name)
	in.TriggerType = strings.TrimSpace(in.TriggerType)
	if in.Name == "" {
		return "name is required"
	}
	if in.TriggerType == "" {
		return "trigger_type is required"
	}
	if in.TriggerConfig == nil {
		in.TriggerConfig = map[string]any{}
	}
	if in.Conditions == nil {
		in.Conditions = []any{}
	}
	if in.Actions == nil {
		in.Actions = []any{}
	}
	return ""
}

func (s *Server) listAutomationRules(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	items, err := s.store.ListAutomationRules(r.Context(), s.orgID)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}

func (s *Server) createAutomationRule(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.AutomationRuleInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeRule(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	item, err := s.store.CreateAutomationRule(r.Context(), s.orgID, in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": item})
}

func (s *Server) updateAutomationRule(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.AutomationRuleInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeRule(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	item, err := s.store.UpdateAutomationRule(r.Context(), s.orgID, chi.URLParam(r, "id"), in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) deleteAutomationRule(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	if err := s.store.DeleteAutomationRule(r.Context(), s.orgID, chi.URLParam(r, "id")); err != nil {
		s.writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) listAutomationRuns(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	items, err := s.store.ListAutomationRuns(r.Context(), s.orgID, 100)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}

func (s *Server) handleCronTick(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	started := time.Now()
	worker := NewWorker(s.store, NewEmailSender(s.cfg, s.log), s.orgID, s.log)
	result, err := worker.RunTick(r.Context())
	if err != nil {
		s.log.Error("cron tick failed", "error", err)
		writeError(w, http.StatusInternalServerError, "cron tick failed")
		return
	}
	if syncer := s.emailSyncer(); syncer.Ready() {
		syncRes := syncer.SyncAll(r.Context(), s.orgID)
		result["emails_accounts"] = syncRes.Accounts
		result["messages_synced"] = syncRes.MessagesSynced
		if len(syncRes.Errors) > 0 {
			result["email_sync_errors"] = syncRes.Errors
		}
	}
	result["status"] = "ok"
	result["started_at"] = started.UTC()
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) handleCronSnapshot(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	started := time.Now()
	worker := NewWorker(s.store, NewEmailSender(s.cfg, s.log), s.orgID, s.log)
	result, err := worker.RunSnapshot(r.Context())
	if err != nil {
		s.log.Error("cron snapshot failed", "error", err)
		writeError(w, http.StatusInternalServerError, "cron snapshot failed")
		return
	}
	result["status"] = "ok"
	result["started_at"] = started.UTC()
	writeJSON(w, http.StatusOK, result)
}
