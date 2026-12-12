package server

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"crm/api/internal/crm"
	"crm/api/internal/email"
	"crm/api/internal/secure"
)

const oauthStateTTL = 15 * time.Minute

type oauthState struct {
	OrganizationID string `json:"org"`
	Provider       string `json:"provider"`
	Nonce          string `json:"nonce"`
	IssuedAt       int64  `json:"iat"`
}

func (s *Server) emailRegistry() *email.Registry {
	return email.NewRegistry(
		email.NewGmail(s.cfg.GoogleClientID, s.cfg.GoogleClientSecret),
		email.NewMicrosoft(s.cfg.MicrosoftClientID, s.cfg.MicrosoftClientSecret, s.cfg.MicrosoftTenant),
	)
}

func (s *Server) emailBox() (*secure.Box, error) {
	return secure.NewBox(s.cfg.EmailTokenKey)
}

func (s *Server) emailSyncer() *EmailSyncer {
	box, err := s.emailBox()
	if err != nil {
		return nil
	}
	return NewEmailSyncer(s.store, box, s.emailRegistry(), s.log)
}

func (s *Server) redirectURI(provider string) string {
	return s.cfg.PublicAPIURL + "/integrations/email/" + provider + "/callback"
}

func (s *Server) listEmailAccounts(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	accounts, err := s.store.ListEmailAccounts(r.Context(), s.orgID)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	reg := s.emailRegistry()
	providers := map[string]bool{
		"gmail":     regProviderConfigured(reg, "gmail"),
		"microsoft": regProviderConfigured(reg, "microsoft"),
	}
	_, boxErr := s.emailBox()
	writeJSON(w, http.StatusOK, map[string]any{
		"data":             accounts,
		"providers":        providers,
		"encryption_ready": boxErr == nil,
	})
}

func regProviderConfigured(reg *email.Registry, name string) bool {
	p, ok := reg.Get(name)
	return ok && p.Configured()
}

func (s *Server) startEmailOAuth(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	providerName := chi.URLParam(r, "provider")
	reg := s.emailRegistry()
	provider, ok := reg.Get(providerName)
	if !ok {
		writeError(w, http.StatusNotFound, "unknown provider")
		return
	}
	if !provider.Configured() {
		writeError(w, http.StatusBadRequest, providerName+" OAuth is not configured")
		return
	}
	box, err := s.emailBox()
	if err != nil {
		writeError(w, http.StatusServiceUnavailable, "email token key not configured")
		return
	}

	state := oauthState{
		OrganizationID: s.orgID,
		Provider:       providerName,
		Nonce:          base64.RawURLEncoding.EncodeToString([]byte(time.Now().UTC().Format(time.RFC3339Nano))),
		IssuedAt:       time.Now().UTC().Unix(),
	}
	payload, err := json.Marshal(state)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "state encode failed")
		return
	}
	encoded := base64.RawURLEncoding.EncodeToString(payload)
	stateToken := encoded + "." + box.SignState(encoded)

	writeJSON(w, http.StatusOK, map[string]any{
		"data": map[string]string{
			"auth_url": provider.AuthURL(stateToken, s.redirectURI(providerName)),
		},
	})
}

func (s *Server) emailOAuthCallback(w http.ResponseWriter, r *http.Request) {
	providerName := chi.URLParam(r, "provider")
	q := r.URL.Query()

	if providerErr := q.Get("error"); providerErr != "" {
		s.redirectBackWithStatus(w, r, "error", providerErr)
		return
	}
	code := q.Get("code")
	if code == "" {
		writeError(w, http.StatusBadRequest, "missing code")
		return
	}

	box, err := s.emailBox()
	if err != nil {
		writeError(w, http.StatusServiceUnavailable, "email token key not configured")
		return
	}
	reg := s.emailRegistry()
	provider, ok := reg.Get(providerName)
	if !ok {
		writeError(w, http.StatusNotFound, "unknown provider")
		return
	}
	if !provider.Configured() {
		writeError(w, http.StatusBadRequest, providerName+" OAuth is not configured")
		return
	}

	state, ok := decodeOAuthState(q.Get("state"), box, providerName)
	if !ok {
		writeError(w, http.StatusBadRequest, "invalid oauth state")
		return
	}
	if time.Since(time.Unix(state.IssuedAt, 0)) > oauthStateTTL {
		writeError(w, http.StatusBadRequest, "oauth state expired")
		return
	}

	token, err := provider.Exchange(r.Context(), code, s.redirectURI(providerName))
	if err != nil {
		s.log.Error("oauth exchange failed", "provider", providerName, "error", err)
		s.redirectBackWithStatus(w, r, "error", "exchange_failed")
		return
	}
	profile, err := provider.Profile(r.Context(), token.AccessToken)
	if err != nil || profile.Email == "" {
		s.log.Error("oauth profile failed", "provider", providerName, "error", err)
		s.redirectBackWithStatus(w, r, "error", "profile_failed")
		return
	}

	accessEnc, err := box.Encrypt(token.AccessToken)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "token encryption failed")
		return
	}
	var refreshEnc string
	if token.RefreshToken != "" {
		if enc, err := box.Encrypt(token.RefreshToken); err == nil {
			refreshEnc = enc
		}
	}
	var expires *time.Time
	if !token.ExpiresAt.IsZero() {
		expires = &token.ExpiresAt
	}
	var displayName *string
	if profile.Name != "" {
		displayName = &profile.Name
	}

	account, err := s.store.UpsertEmailAccount(r.Context(), state.OrganizationID, crm.EmailAccountUpsert{
		Provider:        providerName,
		Email:           profile.Email,
		DisplayName:     displayName,
		AccessTokenEnc:  accessEnc,
		RefreshTokenEnc: refreshEnc,
		ExpiresAt:       expires,
		Scope:           strPtr(token.Scope),
	})
	if err != nil {
		s.log.Error("store email account failed", "provider", providerName, "error", err)
		s.redirectBackWithStatus(w, r, "error", "store_failed")
		return
	}

	if wantsJSON(r) {
		writeJSON(w, http.StatusOK, map[string]any{"data": account})
		return
	}
	dest := s.cfg.FrontendURL + "/integrations?" + url.Values{
		"connected": {providerName},
		"email":     {account.Email},
	}.Encode()
	http.Redirect(w, r, dest, http.StatusFound)
}

func decodeOAuthState(raw string, box *secure.Box, provider string) (oauthState, bool) {
	var state oauthState
	idx := strings.LastIndex(raw, ".")
	if idx <= 0 {
		return state, false
	}
	encoded, sig := raw[:idx], raw[idx+1:]
	if !box.VerifyState(encoded, sig) {
		return state, false
	}
	payload, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return state, false
	}
	if err := json.Unmarshal(payload, &state); err != nil {
		return state, false
	}
	if state.Provider != provider || state.OrganizationID == "" {
		return state, false
	}
	return state, true
}

func wantsJSON(r *http.Request) bool {
	accept := r.Header.Get("Accept")
	return strings.Contains(accept, "application/json")
}

func (s *Server) redirectBackWithStatus(w http.ResponseWriter, r *http.Request, key, value string) {
	if wantsJSON(r) {
		writeError(w, http.StatusBadRequest, value)
		return
	}
	dest := s.cfg.FrontendURL + "/integrations?" + url.Values{key: {value}}.Encode()
	http.Redirect(w, r, dest, http.StatusFound)
}

func (s *Server) deleteEmailAccount(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	if err := s.store.DeleteEmailAccount(r.Context(), s.orgID, chi.URLParam(r, "id")); err != nil {
		s.writeStoreError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) syncEmailAccount(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	syncer := s.emailSyncer()
	if !syncer.Ready() {
		writeError(w, http.StatusServiceUnavailable, "email sync not configured")
		return
	}
	account, err := s.store.GetEmailAccountSecrets(r.Context(), s.orgID, chi.URLParam(r, "id"))
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	synced, err := syncer.SyncAccount(r.Context(), s.orgID, account)
	if err != nil {
		s.log.Error("manual email sync failed", "account", account.ID, "error", err)
		writeError(w, http.StatusBadGateway, "sync failed: "+err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": map[string]any{"messages_synced": synced}})
}

func (s *Server) listEmailThreads(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	limit, offset := pagination(r)
	contactID := strings.TrimSpace(r.URL.Query().Get("contact_id"))
	threads, err := s.store.ListEmailThreads(r.Context(), s.orgID, contactID, limit, offset)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": threads})
}

func (s *Server) getEmailThread(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	id := chi.URLParam(r, "id")
	thread, err := s.store.GetEmailThread(r.Context(), s.orgID, id)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	messages, err := s.store.ListEmailThreadMessages(r.Context(), s.orgID, id)
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": map[string]any{"thread": thread, "messages": messages}})
}

type linkEmailThreadInput struct {
	ContactID *string `json:"contact_id"`
	CompanyID *string `json:"company_id"`
	DealID    *string `json:"deal_id"`
}

func (s *Server) linkEmailThread(w http.ResponseWriter, r *http.Request) {
	if !s.requireOrg(w) {
		return
	}
	var in linkEmailThreadInput
	if err := decodeJSON(r, &in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	thread, err := s.store.LinkEmailThread(r.Context(), s.orgID, chi.URLParam(r, "id"), crm.EmailThreadLink{
		ContactID: normalizeUUIDPtr(in.ContactID),
		CompanyID: normalizeUUIDPtr(in.CompanyID),
		DealID:    normalizeUUIDPtr(in.DealID),
	})
	if err != nil {
		s.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": thread})
}

func normalizeUUIDPtr(v *string) *string {
	if v == nil {
		return nil
	}
	trimmed := strings.TrimSpace(*v)
	if trimmed == "" {
		return nil
	}
	return &trimmed
}
