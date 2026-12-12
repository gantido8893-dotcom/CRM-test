package email

import (
	"context"
	"encoding/base64"
	"fmt"
	"net/url"
	"strings"
	"time"
)

const (
	gmailAuthURL  = "https://accounts.google.com/o/oauth2/v2/auth"
	gmailTokenURL = "https://oauth2.googleapis.com/token"
	gmailUserInfo = "https://openidconnect.googleapis.com/v1/userinfo"
	gmailAPIBase  = "https://gmail.googleapis.com/gmail/v1/users/me"
	gmailScope    = "openid email profile https://www.googleapis.com/auth/gmail.readonly"
)

type Gmail struct {
	ClientID     string
	ClientSecret string
	client       httpClient
}

func NewGmail(clientID, clientSecret string) *Gmail {
	return &Gmail{ClientID: clientID, ClientSecret: clientSecret, client: newHTTPClient()}
}

func (g *Gmail) Name() string { return "gmail" }

func (g *Gmail) Configured() bool { return g.ClientID != "" && g.ClientSecret != "" }

func (g *Gmail) AuthURL(state, redirectURI string) string {
	q := url.Values{
		"client_id":     {g.ClientID},
		"redirect_uri":  {redirectURI},
		"response_type": {"code"},
		"scope":         {gmailScope},
		"access_type":   {"offline"},
		"prompt":        {"consent"},
		"state":         {state},
	}
	return gmailAuthURL + "?" + q.Encode()
}

func (g *Gmail) Exchange(ctx context.Context, code, redirectURI string) (Token, error) {
	return postToken(ctx, g.client, gmailTokenURL, url.Values{
		"code":          {code},
		"client_id":     {g.ClientID},
		"client_secret": {g.ClientSecret},
		"redirect_uri":  {redirectURI},
		"grant_type":    {"authorization_code"},
	})
}

func (g *Gmail) Refresh(ctx context.Context, refreshToken string) (Token, error) {
	return postToken(ctx, g.client, gmailTokenURL, url.Values{
		"refresh_token": {refreshToken},
		"client_id":     {g.ClientID},
		"client_secret": {g.ClientSecret},
		"grant_type":    {"refresh_token"},
	})
}

type gmailUser struct {
	Email string `json:"email"`
	Name  string `json:"name"`
}

func (g *Gmail) Profile(ctx context.Context, accessToken string) (Profile, error) {
	var u gmailUser
	if err := getJSON(ctx, g.client, gmailUserInfo, accessToken, &u); err != nil {
		return Profile{}, err
	}
	return Profile{Email: u.Email, Name: u.Name}, nil
}

type gmailListResponse struct {
	Messages []struct {
		ID       string `json:"id"`
		ThreadID string `json:"threadId"`
	} `json:"messages"`
}

type gmailMessage struct {
	ID           string `json:"id"`
	ThreadID     string `json:"threadId"`
	InternalDate string `json:"internalDate"`
	Snippet      string `json:"snippet"`
	Payload      struct {
		Headers []struct {
			Name  string `json:"name"`
			Value string `json:"value"`
		} `json:"headers"`
		MimeType string `json:"mimeType"`
		Body     struct {
			Data string `json:"data"`
		} `json:"body"`
		Parts []gmailPart `json:"parts"`
	} `json:"payload"`
}

type gmailPart struct {
	MimeType string `json:"mimeType"`
	Body     struct {
		Data string `json:"data"`
	} `json:"body"`
	Parts []gmailPart `json:"parts"`
}

func (g *Gmail) Fetch(ctx context.Context, accessToken, accountEmail string, cursor map[string]any, limit int) ([]Message, map[string]any, error) {
	if limit <= 0 || limit > 100 {
		limit = 25
	}
	var after int64
	if v, ok := cursor["after"]; ok {
		switch n := v.(type) {
		case float64:
			after = int64(n)
		case int64:
			after = n
		case int:
			after = int64(n)
		}
	}

	params := url.Values{"maxResults": {fmt.Sprintf("%d", limit)}}
	if after > 0 {
		params.Set("q", fmt.Sprintf("after:%d", after))
	}
	var list gmailListResponse
	if err := getJSON(ctx, g.client, gmailAPIBase+"/messages?"+params.Encode(), accessToken, &list); err != nil {
		return nil, nil, err
	}

	messages := make([]Message, 0, len(list.Messages))
	var maxInternal int64 = after
	for _, item := range list.Messages {
		var full gmailMessage
		if err := getJSON(ctx, g.client, gmailAPIBase+"/messages/"+url.PathEscape(item.ID)+"?format=full", accessToken, &full); err != nil {
			continue
		}
		msg := gmailToMessage(full, accountEmail)
		if msg.ProviderMessageID == "" {
			continue
		}
		messages = append(messages, msg)
		if ms := parseUnixMillis(full.InternalDate); ms > maxInternal {
			maxInternal = ms / 1000
		}
	}

	newCursor := map[string]any{"after": maxInternal}
	return messages, newCursor, nil
}

func gmailToMessage(m gmailMessage, accountEmail string) Message {
	headers := map[string]string{}
	for _, h := range m.Payload.Headers {
		headers[strings.ToLower(h.Name)] = h.Value
	}
	from := headers["from"]
	fromEmail := extractEmail(from)
	direction := "inbound"
	if equalEmail(fromEmail, accountEmail) {
		direction = "outbound"
	}
	text, html := gmailBody(m.Payload.MimeType, m.Payload.Body.Data, m.Payload.Parts)
	return Message{
		ProviderMessageID: m.ID,
		ProviderThreadID:  m.ThreadID,
		Direction:         direction,
		FromEmail:         fromEmail,
		FromName:          extractName(from),
		ToEmails:          splitAddresses(headers["to"]),
		CcEmails:          splitAddresses(headers["cc"]),
		Subject:           headers["subject"],
		Snippet:           m.Snippet,
		BodyText:          text,
		BodyHTML:          html,
		SentAt:            time.UnixMilli(parseUnixMillis(m.InternalDate)).UTC(),
	}
}

func gmailBody(mimeType, data string, parts []gmailPart) (string, string) {
	var textParts, htmlParts []string
	if len(parts) == 0 {
		decoded := decodeBase64URL(data)
		switch {
		case strings.HasPrefix(mimeType, "text/html"):
			htmlParts = append(htmlParts, decoded)
		case strings.HasPrefix(mimeType, "text/plain"):
			textParts = append(textParts, decoded)
		}
	}
	for _, p := range parts {
		t, h := gmailBody(p.MimeType, p.Body.Data, p.Parts)
		if t != "" {
			textParts = append(textParts, t)
		}
		if h != "" {
			htmlParts = append(htmlParts, h)
		}
	}
	return strings.Join(textParts, "\n"), strings.Join(htmlParts, "\n")
}

func decodeBase64URL(value string) string {
	value = strings.TrimSpace(value)
	if value == "" {
		return ""
	}
	if decoded, err := base64.RawURLEncoding.DecodeString(value); err == nil {
		return string(decoded)
	}
	if decoded, err := base64.URLEncoding.DecodeString(value); err == nil {
		return string(decoded)
	}
	return ""
}

func parseUnixMillis(value string) int64 {
	if value == "" {
		return 0
	}
	var ms int64
	fmt.Sscanf(value, "%d", &ms)
	return ms
}
