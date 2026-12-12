package server

import (
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"crm/api/internal/crm"
)

var validActivityTypes = map[string]bool{"call": true, "meeting": true, "note": true, "task": true, "email": true}

func normalizeActivity(in *crm.ActivityInput) string {
	in.Type = strings.ToLower(strings.TrimSpace(in.Type))
	if !validActivityTypes[in.Type] {
		return "type must be call, meeting, note, task, or email"
	}
	in.Subject = strings.TrimSpace(in.Subject)
	if in.Subject == "" {
		return "subject is required"
	}
	return ""
}

func (s *Server) listActivities(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	limit, offset := pagination(r)
	items, err := s.store.ListActivities(
		r.Context(),
		s.orgID,
		strings.TrimSpace(r.URL.Query().Get("related_type")),
		strings.TrimSpace(r.URL.Query().Get("related_id")),
		limit,
		offset,
	)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}

func (s *Server) getActivity(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	item, err := s.store.GetActivity(r.Context(), s.orgID, chi.URLParam(r, "id"))
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) createActivity(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.ActivityInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeActivity(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	user := currentUser(r)
	if in.OwnerID == nil && user.ID != "" {
		in.OwnerID = &user.ID
	}
	item, err := s.store.CreateActivity(r.Context(), s.orgID, in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": item})
}

func (s *Server) updateActivity(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.ActivityInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeActivity(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	item, err := s.store.UpdateActivity(r.Context(), s.orgID, chi.URLParam(r, "id"), in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) deleteActivity(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	if err := s.store.DeleteActivity(r.Context(), s.orgID, chi.URLParam(r, "id")); err != nil {
		s.writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
