package server

import (
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"crm/api/internal/crm"
)

func (s *Server) listContacts(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	limit, offset := pagination(r)
	items, err := s.store.ListContacts(
		r.Context(),
		s.orgID,
		strings.TrimSpace(r.URL.Query().Get("q")),
		strings.TrimSpace(r.URL.Query().Get("company_id")),
		limit,
		offset,
	)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}

func (s *Server) getContact(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	item, err := s.store.GetContact(r.Context(), s.orgID, chi.URLParam(r, "id"))
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) createContact(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.ContactInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	in.FirstName = strings.TrimSpace(in.FirstName)
	in.LastName = strings.TrimSpace(in.LastName)
	if in.FirstName == "" && in.LastName == "" {
		writeError(w, http.StatusBadRequest, "first_name or last_name is required")
		return
	}
	user := currentUser(r)
	if in.OwnerID == nil && user.ID != "" {
		in.OwnerID = &user.ID
	}
	item, err := s.store.CreateContact(r.Context(), s.orgID, in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": item})
}

func (s *Server) updateContact(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.ContactInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	in.FirstName = strings.TrimSpace(in.FirstName)
	in.LastName = strings.TrimSpace(in.LastName)
	if in.FirstName == "" && in.LastName == "" {
		writeError(w, http.StatusBadRequest, "first_name or last_name is required")
		return
	}
	item, err := s.store.UpdateContact(r.Context(), s.orgID, chi.URLParam(r, "id"), in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) deleteContact(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	if err := s.store.DeleteContact(r.Context(), s.orgID, chi.URLParam(r, "id")); err != nil {
		s.writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
