package email

import (
	"encoding/base64"
	"testing"
)

func TestExtractEmailAndName(t *testing.T) {
	cases := []struct {
		in    string
		email string
		name  string
	}{
		{"Jane Doe <jane@acme.com>", "jane@acme.com", "Jane Doe"},
		{"jane@acme.com", "jane@acme.com", ""},
		{`"Doe, Jane" <jane@acme.com>`, "jane@acme.com", `Doe, Jane`},
	}
	for _, c := range cases {
		if got := extractEmail(c.in); got != c.email {
			t.Fatalf("extractEmail(%q) = %q want %q", c.in, got, c.email)
		}
		if got := extractName(c.in); got != c.name {
			t.Fatalf("extractName(%q) = %q want %q", c.in, got, c.name)
		}
	}
}

func TestSplitAddresses(t *testing.T) {
	got := splitAddresses("a@x.com, Bob <b@y.com>, ,c@z.com")
	if len(got) != 3 {
		t.Fatalf("len = %d want 3 (%v)", len(got), got)
	}
	if got[1] != "b@y.com" || got[2] != "c@z.com" {
		t.Fatalf("unexpected addresses: %v", got)
	}
}

func TestDecodeBase64URL(t *testing.T) {
	raw := base64.RawURLEncoding.EncodeToString([]byte("hello world"))
	if got := decodeBase64URL(raw); got != "hello world" {
		t.Fatalf("got %q", got)
	}
	if got := decodeBase64URL(""); got != "" {
		t.Fatalf("empty got %q", got)
	}
}

func TestGmailBody(t *testing.T) {
	text := base64.RawURLEncoding.EncodeToString([]byte("plain text"))
	html := base64.RawURLEncoding.EncodeToString([]byte("<p>html</p>"))
	parts := []gmailPart{
		{MimeType: "text/plain", Body: struct {
			Data string `json:"data"`
		}{Data: text}},
		{MimeType: "text/html", Body: struct {
			Data string `json:"data"`
		}{Data: html}},
	}
	gotText, gotHTML := gmailBody("multipart/alternative", "", parts)
	if gotText != "plain text" {
		t.Fatalf("text = %q", gotText)
	}
	if gotHTML != "<p>html</p>" {
		t.Fatalf("html = %q", gotHTML)
	}
}
