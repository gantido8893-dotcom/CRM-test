package server

import (
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"crm/api/internal/crm"
)

var validCurrencies = map[string]bool{"PHP": true, "USD": true}
var validDealStatuses = map[string]bool{"open": true, "won": true, "lost": true}

func normalizeDeal(in *crm.DealInput) string {
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" {
		return "name is required"
	}
	if in.Currency == "" {
		in.Currency = "PHP"
	}
	in.Currency = strings.ToUpper(in.Currency)
	if !validCurrencies[in.Currency] {
		return "currency must be PHP or USD"
	}
	if in.Status == "" {
		in.Status = "open"
	}
	if !validDealStatuses[in.Status] {
		return "status must be open, won, or lost"
	}
	if in.Probability < 0 || in.Probability > 100 {
		return "probability must be between 0 and 100"
	}
	if in.Amount < 0 {
		return "amount must be zero or greater"
	}
	return ""
}

func (s *Server) listDeals(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	limit, offset := pagination(r)
	items, err := s.store.ListDeals(
		r.Context(),
		s.orgID,
		strings.TrimSpace(r.URL.Query().Get("status")),
		strings.TrimSpace(r.URL.Query().Get("stage_id")),
		limit,
		offset,
	)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}

func (s *Server) getDeal(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	item, err := s.store.GetDeal(r.Context(), s.orgID, chi.URLParam(r, "id"))
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) createDeal(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.DealInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeDeal(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	user := currentUser(r)
	if in.OwnerID == nil && user.ID != "" {
		in.OwnerID = &user.ID
	}
	item, err := s.store.CreateDeal(r.Context(), s.orgID, in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": item})
}

func (s *Server) updateDeal(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in crm.DealInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	if msg := normalizeDeal(&in); msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	item, err := s.store.UpdateDeal(r.Context(), s.orgID, chi.URLParam(r, "id"), in)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": item})
}

func (s *Server) deleteDeal(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	if err := s.store.DeleteDeal(r.Context(), s.orgID, chi.URLParam(r, "id")); err != nil {
		s.writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
