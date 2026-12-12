package server

import (
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"crm/api/internal/auth"
	"crm/api/internal/config"
	"crm/api/internal/crm"
)

type Server struct {
	cfg      config.Config
	verifier *auth.Verifier
	store    *crm.Store
	orgID    string
	log      *slog.Logger
}

func NewServer(cfg config.Config, verifier *auth.Verifier, store *crm.Store, orgID string, log *slog.Logger) *Server {
	return &Server{cfg: cfg, verifier: verifier, store: store, orgID: orgID, log: log}
}

func (s *Server) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Recoverer)
	r.Use(s.cors)

	r.Get("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	r.Get("/readyz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
	})

	r.Route("/auth", func(r chi.Router) {
		r.With(s.requireAuth).Get("/me", s.handleMe)
	})

	r.Route("/companies", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/", s.listCompanies)
		r.Post("/", s.createCompany)
		r.Get("/{id}", s.getCompany)
		r.Put("/{id}", s.updateCompany)
		r.Delete("/{id}", s.deleteCompany)
	})

	r.Route("/contacts", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/", s.listContacts)
		r.Post("/", s.createContact)
		r.Get("/{id}", s.getContact)
		r.Put("/{id}", s.updateContact)
		r.Delete("/{id}", s.deleteContact)
	})

	r.Route("/deals", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/", s.listDeals)
		r.Post("/", s.createDeal)
		r.Get("/{id}", s.getDeal)
		r.Put("/{id}", s.updateDeal)
		r.Delete("/{id}", s.deleteDeal)
	})

	r.Route("/activities", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/", s.listActivities)
		r.Post("/", s.createActivity)
		r.Get("/{id}", s.getActivity)
		r.Put("/{id}", s.updateActivity)
		r.Delete("/{id}", s.deleteActivity)
	})

	r.Route("/pipelines", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/", s.listPipelines)
	})

	r.Route("/email-templates", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/", s.listEmailTemplates)
		r.Post("/", s.createEmailTemplate)
		r.Put("/{id}", s.updateEmailTemplate)
		r.Delete("/{id}", s.deleteEmailTemplate)
	})

	r.Route("/automations", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/rules", s.listAutomationRules)
		r.Post("/rules", s.createAutomationRule)
		r.Put("/rules/{id}", s.updateAutomationRule)
		r.Delete("/rules/{id}", s.deleteAutomationRule)
		r.Get("/runs", s.listAutomationRuns)
	})

	r.Route("/integrations", func(r chi.Router) {
		r.Get("/email/{provider}/callback", s.emailOAuthCallback)
		r.Group(func(r chi.Router) {
			r.Use(s.requireAuth)
			r.Get("/email/accounts", s.listEmailAccounts)
			r.Delete("/email/accounts/{id}", s.deleteEmailAccount)
			r.Post("/email/accounts/{id}/sync", s.syncEmailAccount)
			r.Get("/email/{provider}/start", s.startEmailOAuth)
		})
	})

	r.Route("/emails", func(r chi.Router) {
		r.Use(s.requireAuth)
		r.Get("/threads", s.listEmailThreads)
		r.Get("/threads/{id}", s.getEmailThread)
		r.Post("/threads/{id}/link", s.linkEmailThread)
	})

	r.Route("/internal", func(r chi.Router) {
		r.With(s.requireCronSecret).Post("/cron/tick", s.handleCronTick)
		r.With(s.requireCronSecret).Post("/cron/snapshot", s.handleCronSnapshot)
	})

	return r
}
