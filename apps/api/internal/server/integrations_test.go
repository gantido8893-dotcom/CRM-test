package server

import (
	"encoding/base64"
	"encoding/json"
	"testing"
	"time"

	"crm/api/internal/secure"
)

func TestDecodeOAuthState(t *testing.T) {
	box, err := secure.NewBox("MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=")
	if err != nil {
		t.Fatalf("box: %v", err)
	}
	state := oauthState{
		OrganizationID: "org-1",
		Provider:       "gmail",
		Nonce:          "n",
		IssuedAt:       time.Now().Unix(),
	}
	payload, _ := json.Marshal(state)
	encoded := base64.RawURLEncoding.EncodeToString(payload)
	token := encoded + "." + box.SignState(encoded)

	got, ok := decodeOAuthState(token, box, "gmail")
	if !ok {
		t.Fatal("valid state rejected")
	}
	if got.OrganizationID != "org-1" {
		t.Fatalf("org = %q", got.OrganizationID)
	}

	if _, ok := decodeOAuthState(token, box, "microsoft"); ok {
		t.Fatal("provider mismatch accepted")
	}

	if _, ok := decodeOAuthState(token+"x", box, "gmail"); ok {
		t.Fatal("tampered signature accepted")
	}
	if _, ok := decodeOAuthState("garbage", box, "gmail"); ok {
		t.Fatal("garbage state accepted")
	}
}
