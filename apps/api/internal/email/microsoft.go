package email

import (
	"context"
	"fmt"
	"net/url"
	"strings"
	"time"
)

const (
	graphScope    = "offline_access User.Read Mail.Read"
	graphMeURL    = "https://graph.microsoft.com/v1.0/me"
	graphMailBase = "https://graph.microsoft.com/v1.0/me/messages"
)

type Microsoft struct {
	ClientID     string
	ClientSecret string
	Tenant       string
	client       httpClient
}

func NewMicrosoft(clientID, clientSecret, tenant string) *Microsoft {
	if tenant == "" {
		tenant = "common"
	}
	return &Microsoft{ClientID: clientID, ClientSecret: clientSecret, Tenant: tenant, client: newHTTPClient()}
}

func (m *Microsoft) Name() string { return "microsoft" }

func (m *Microsoft) Configured() bool { return m.ClientID != "" && m.ClientSecret != "" }

func (m *Microsoft) authBase() string {
	return "https://login.microsoftonline.com/" + url.PathEscape(m.Tenant) + "/oauth2/v2.0"
}

func (m *Microsoft) AuthURL(state, redirectURI string) string {
	q := url.Values{
		"client_id":     {m.ClientID},
		"response_type": {"code"},
		"redirect_uri":  {redirectURI},
		"response_mode": {"query"},
		"scope":         {graphScope},
		"state":         {state},
	}
	return m.authBase() + "/authorize?" + q.Encode()
}

func (m *Microsoft) Exchange(ctx context.Context, code, redirectURI string) (Token, error) {
	return postToken(ctx, m.client, m.authBase()+"/token", url.Values{
		"code":          {code},
		"client_id":     {m.ClientID},
		"client_secret": {m.ClientSecret},
		"redirect_uri":  {redirectURI},
		"grant_type":    {"authorization_code"},
		"scope":         {graphScope},
	})
}

func (m *Microsoft) Refresh(ctx context.Context, refreshToken string) (Token, error) {
	return postToken(ctx, m.client, m.authBase()+"/token", url.Values{
		"refresh_token": {refreshToken},
		"client_id":     {m.ClientID},
		"client_secret": {m.ClientSecret},
		"grant_type":    {"refresh_token"},
		"scope":         {graphScope},
	})
}

type graphMe struct {
	Mail              string `json:"mail"`
	UserPrincipalName string `json:"userPrincipalName"`
	DisplayName       string `json:"displayName"`
}

func (m *Microsoft) Profile(ctx context.Context, accessToken string) (Profile, error) {
	var me graphMe
	if err := getJSON(ctx, m.client, graphMeURL, accessToken, &me); err != nil {
		return Profile{}, err
	}
	addr := me.Mail
	if addr == "" {
		addr = me.UserPrincipalName
	}
	return Profile{Email: addr, Name: me.DisplayName}, nil
}

type graphEmailAddress struct {
	Name    string `json:"name"`
	Address string `json:"address"`
}

type graphRecipient struct {
	EmailAddress graphEmailAddress `json:"emailAddress"`
}

type graphMessage struct {
	ID               string `json:"id"`
	ConversationID   string `json:"conversationId"`
	Subject          string `json:"subject"`
	BodyPreview      string `json:"bodyPreview"`
	ReceivedDateTime string `json:"receivedDateTime"`
	SentDateTime     string `json:"sentDateTime"`
	Body             struct {
		Content     string `json:"content"`
		ContentType string `json:"contentType"`
	} `json:"body"`
	From struct {
		EmailAddress graphEmailAddress `json:"emailAddress"`
	} `json:"from"`
	ToRecipients []graphRecipient `json:"toRecipients"`
	CcRecipients []graphRecipient `json:"ccRecipients"`
}

type graphListResponse struct {
	Value []graphMessage `json:"value"`
}

func (m *Microsoft) Fetch(ctx context.Context, accessToken, accountEmail string, cursor map[string]any, limit int) ([]Message, map[string]any, error) {
	if limit <= 0 || limit > 100 {
		limit = 25
	}
	params := url.Values{
		"$top":     {fmt.Sprintf("%d", limit)},
		"$select":  {"id,conversationId,subject,bodyPreview,body,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime"},
		"$orderby": {"receivedDateTime desc"},
	}
	lastReceived := ""
	if v, ok := cursor["last_received_at"].(string); ok {
		lastReceived = v
	}
	if lastReceived != "" {
		params.Set("$filter", "receivedDateTime gt "+lastReceived)
	}

	var list graphListResponse
	if err := getJSON(ctx, m.client, graphMailBase+"?"+params.Encode(), accessToken, &list); err != nil {
		return nil, nil, err
	}

	messages := make([]Message, 0, len(list.Value))
	maxReceived := lastReceived
	for _, g := range list.Value {
		msg := graphToMessage(g, accountEmail)
		if msg.ProviderMessageID == "" {
			continue
		}
		messages = append(messages, msg)
		if g.ReceivedDateTime > maxReceived {
			maxReceived = g.ReceivedDateTime
		}
	}
	newCursor := map[string]any{"last_received_at": maxReceived}
	return messages, newCursor, nil
}

func graphToMessage(g graphMessage, accountEmail string) Message {
	direction := "inbound"
	if equalEmail(g.From.EmailAddress.Address, accountEmail) {
		direction = "outbound"
	}
	threadID := g.ConversationID
	if threadID == "" {
		threadID = g.ID
	}
	sent := g.ReceivedDateTime
	if sent == "" {
		sent = g.SentDateTime
	}
	sentAt := time.Time{}
	if sent != "" {
		if parsed, err := time.Parse(time.RFC3339, sent); err == nil {
			sentAt = parsed.UTC()
		}
	}
	var bodyText, bodyHTML string
	if strings.EqualFold(g.Body.ContentType, "html") {
		bodyHTML = g.Body.Content
	} else {
		bodyText = g.Body.Content
	}
	to := make([]string, 0, len(g.ToRecipients))
	for _, r := range g.ToRecipients {
		if r.EmailAddress.Address != "" {
			to = append(to, r.EmailAddress.Address)
		}
	}
	cc := make([]string, 0, len(g.CcRecipients))
	for _, r := range g.CcRecipients {
		if r.EmailAddress.Address != "" {
			cc = append(cc, r.EmailAddress.Address)
		}
	}
	return Message{
		ProviderMessageID: g.ID,
		ProviderThreadID:  threadID,
		Direction:         direction,
		FromEmail:         g.From.EmailAddress.Address,
		FromName:          g.From.EmailAddress.Name,
		ToEmails:          to,
		CcEmails:          cc,
		Subject:           g.Subject,
		Snippet:           g.BodyPreview,
		BodyText:          bodyText,
		BodyHTML:          bodyHTML,
		SentAt:            sentAt,
	}
}
