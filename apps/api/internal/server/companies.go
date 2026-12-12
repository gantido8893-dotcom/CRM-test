package server

import (
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"crm/api/internal/crm"
)

func (s *Server) listCompanies(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	limit, offset := pagination(r)
	items, err := s.store.ListCompanies(r.Context(), s.orgID, strings.TrimSpace(r.URL.Query().Get("q")), limit, offset)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}

func (s *Server) getCompany(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	item, err := s.store.GetCompany(r.Context(), s.orgID, chi.URLParam(r, "id"))
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) createCompany(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.CompanyInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}
	user := currentUser(r)
	if in.OwnerID == nil && user.ID != "" {
		in.OwnerID = &user.ID
	}
	item, err := s.store.CreateCompany(r.Context(), s.orgID, in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": item})
}

func (s *Server) updateCompany(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.CompanyInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}
	item, err := s.store.UpdateCompany(r.Context(), s.orgID, chi.URLParam(r, "id"), in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) deleteCompany(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	if err := s.store.DeleteCompany(r.Context(), s.orgID, chi.URLParam(r, "id")); err != nil {
		s.writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
