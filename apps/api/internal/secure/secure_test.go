package secure

import (
	"encoding/base64"
	"testing"
)

func testBox(t *testing.T) *Box {
	t.Helper()
	raw := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef"))
	box, err := NewBox(raw)
	if err != nil {
		t.Fatalf("NewBox: %v", err)
	}
	return box
}

func TestEncryptRoundTrip(t *testing.T) {
	box := testBox(t)
	secret := "refresh-token-123"
	enc, err := box.Encrypt(secret)
	if err != nil {
		t.Fatalf("Encrypt: %v", err)
	}
	if enc == secret {
		t.Fatal("ciphertext equals plaintext")
	}
	dec, err := box.Decrypt(enc)
	if err != nil {
		t.Fatalf("Decrypt: %v", err)
	}
	if dec != secret {
		t.Fatalf("got %q want %q", dec, secret)
	}
}

func TestStateSignature(t *testing.T) {
	box := testBox(t)
	state := "gmail:org:nonce"
	sig := box.SignState(state)
	if !box.VerifyState(state, sig) {
		t.Fatal("valid signature rejected")
	}
	if box.VerifyState(state+"x", sig) {
		t.Fatal("tampered state accepted")
	}
	if box.VerifyState(state, "not-base64!!") {
		t.Fatal("garbage signature accepted")
	}
}

func TestInvalidKey(t *testing.T) {
	if _, err := NewBox("short"); err != ErrInvalidKey {
		t.Fatalf("got %v want ErrInvalidKey", err)
	}
	if _, err := NewBox(""); err != ErrNotConfigured {
		t.Fatalf("got %v want ErrNotConfigured", err)
	}
}
