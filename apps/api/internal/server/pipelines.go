package server

import "net/http"

func (s *Server) listPipelines(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	items, err := s.store.ListPipelines(r.Context(), s.orgID)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": items})
}
