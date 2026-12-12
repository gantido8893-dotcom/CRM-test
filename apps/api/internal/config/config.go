package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Port              string
	DatabaseURL       string
	SupabaseURL       string
	SupabaseJWKSURL   string
	SupabaseJWTSecret string
	CronSecret        string
	AllowedOrigin     string
	SMTPHost          string
	SMTPPort          int
	SMTPUser          string
	SMTPPass          string
	SMTPFrom          string

	PublicAPIURL          string
	FrontendURL           string
	EmailTokenKey         string
	GoogleClientID        string
	GoogleClientSecret    string
	MicrosoftClientID     string
	MicrosoftClientSecret string
	MicrosoftTenant       string
}

func Load() (Config, error) {
	supabaseURL := os.Getenv("SUPABASE_URL")

	cfg := Config{
		Port:              getEnv("PORT", "8080"),
		DatabaseURL:       os.Getenv("DATABASE_URL"),
		SupabaseURL:       supabaseURL,
		SupabaseJWKSURL:   getEnv("SUPABASE_JWKS_URL", jwksFromURL(supabaseURL)),
		SupabaseJWTSecret: os.Getenv("SUPABASE_JWT_SECRET"),
		CronSecret:        os.Getenv("CRON_SECRET"),
		AllowedOrigin:     getEnv("ALLOWED_ORIGIN", "http://localhost:3000"),
		SMTPHost:          getEnv("SMTP_HOST", "smtp.gmail.com"),
		SMTPPort:          getEnvInt("SMTP_PORT", 587),
		SMTPUser:          os.Getenv("SMTP_USER"),
		SMTPPass:          os.Getenv("SMTP_PASS"),
		SMTPFrom:          os.Getenv("SMTP_FROM"),

		PublicAPIURL:          strings.TrimRight(getEnv("PUBLIC_API_URL", "http://localhost:8080"), "/"),
		FrontendURL:           strings.TrimRight(getEnv("FRONTEND_URL", "http://localhost:3000"), "/"),
		EmailTokenKey:         os.Getenv("EMAIL_TOKEN_KEY"),
		GoogleClientID:        os.Getenv("GOOGLE_CLIENT_ID"),
		GoogleClientSecret:    os.Getenv("GOOGLE_CLIENT_SECRET"),
		MicrosoftClientID:     os.Getenv("MICROSOFT_CLIENT_ID"),
		MicrosoftClientSecret: os.Getenv("MICROSOFT_CLIENT_SECRET"),
		MicrosoftTenant:       getEnv("MICROSOFT_TENANT", "common"),
	}

	if cfg.DatabaseURL == "" {
		return Config{}, fmt.Errorf("DATABASE_URL is required")
	}
	if cfg.SupabaseJWKSURL == "" && cfg.SupabaseJWTSecret == "" {
		return Config{}, fmt.Errorf("set SUPABASE_URL (for JWKS) or SUPABASE_JWT_SECRET")
	}
	if cfg.CronSecret == "" {
		return Config{}, fmt.Errorf("CRON_SECRET is required")
	}

	return cfg, nil
}

func jwksFromURL(base string) string {
	if base == "" {
		return ""
	}
	return strings.TrimRight(base, "/") + "/auth/v1/.well-known/jwks.json"
}

func getEnv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	parsed, err := strconv.Atoi(value)
	if err != nil {
		return fallback
	}
	return parsed
}
