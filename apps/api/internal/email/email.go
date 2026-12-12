package email

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

var (
	ErrNotConfigured   = errors.New("email provider not configured")
	ErrUnknownProvider = errors.New("unknown email provider")
)

type Token struct {
	AccessToken  string
	RefreshToken string
	ExpiresAt    time.Time
	Scope        string
}

type Profile struct {
	Email string
	Name  string
}

type Message struct {
	ProviderMessageID string
	ProviderThreadID  string
	Direction         string
	FromEmail         string
	FromName          string
	ToEmails          []string
	CcEmails          []string
	Subject           string
	Snippet           string
	BodyText          string
	BodyHTML          string
	SentAt            time.Time
}

// Provider abstracts an email mailbox OAuth provider (Gmail or Microsoft Graph).
type Provider interface {
	Name() string
	Configured() bool
	AuthURL(state, redirectURI string) string
	Exchange(ctx context.Context, code, redirectURI string) (Token, error)
	Refresh(ctx context.Context, refreshToken string) (Token, error)
	Profile(ctx context.Context, accessToken string) (Profile, error)
	// Fetch returns messages newer than cursor and an updated cursor.
	Fetch(ctx context.Context, accessToken, accountEmail string, cursor map[string]any, limit int) ([]Message, map[string]any, error)
}

type Registry struct {
	providers map[string]Provider
}

func NewRegistry(providers ...Provider) *Registry {
	m := make(map[string]Provider, len(providers))
	for _, p := range providers {
		m[p.Name()] = p
	}
	return &Registry{providers: m}
}

func (r *Registry) Get(name string) (Provider, bool) {
	if r == nil {
		return nil, false
	}
	p, ok := r.providers[name]
	return p, ok
}

// Configured lists providers that have the required OAuth credentials set.
func (r *Registry) Configured() []string {
	out := []string{}
	if r == nil {
		return out
	}
	for name, p := range r.providers {
		if p.Configured() {
			out = append(out, name)
		}
	}
	return out
}

type httpClient interface {
	Do(*http.Request) (*http.Response, error)
}

func newHTTPClient() httpClient {
	return &http.Client{Timeout: 25 * time.Second}
}

// tokenResponse is the OAuth token endpoint payload (RFC 6749).
type tokenResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresIn    int    `json:"expires_in"`
	Scope        string `json:"scope"`
	TokenType    string `json:"token_type"`
	Error        string `json:"error"`
	ErrorDesc    string `json:"error_description"`
}

func postToken(ctx context.Context, client httpClient, endpoint string, form url.Values) (Token, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return Token{}, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return Token{}, err
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	var tr tokenResponse
	if err := json.Unmarshal(body, &tr); err != nil {
		return Token{}, fmt.Errorf("token response: %w", err)
	}
	if resp.StatusCode >= 400 || tr.Error != "" {
		return Token{}, fmt.Errorf("token exchange failed: %s %s", tr.Error, tr.ErrorDesc)
	}
	tok := Token{AccessToken: tr.AccessToken, RefreshToken: tr.RefreshToken, Scope: tr.Scope}
	if tr.ExpiresIn > 0 {
		tok.ExpiresAt = time.Now().UTC().Add(time.Duration(tr.ExpiresIn) * time.Second)
	}
	return tok, nil
}

func getJSON(ctx context.Context, client httpClient, endpoint, accessToken string, dst any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)
	req.Header.Set("Accept", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if resp.StatusCode >= 400 {
		return fmt.Errorf("request %s: status %d: %s", endpoint, resp.StatusCode, strings.TrimSpace(string(body)))
	}
	if err := json.Unmarshal(body, dst); err != nil {
		return fmt.Errorf("decode %s: %w", endpoint, err)
	}
	return nil
}

// splitAddresses parses a comma-separated address header into bare email addresses.
func splitAddresses(value string) []string {
	out := []string{}
	for _, part := range strings.Split(value, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		out = append(out, extractEmail(part))
	}
	return out
}

// extractEmail pulls the bare email out of `Name <user@example.com>` or `user@example.com`.
func extractEmail(value string) string {
	value = strings.TrimSpace(value)
	if i := strings.LastIndex(value, "<"); i >= 0 {
		if j := strings.Index(value[i:], ">"); j >= 0 {
			return strings.TrimSpace(value[i+1 : i+j])
		}
	}
	return value
}

func extractName(value string) string {
	value = strings.TrimSpace(value)
	if i := strings.LastIndex(value, "<"); i > 0 {
		name := strings.TrimSpace(value[:i])
		return strings.Trim(name, `"'`)
	}
	return ""
}

func equalEmail(a, b string) bool {
	return strings.EqualFold(strings.TrimSpace(a), strings.TrimSpace(b))
}
