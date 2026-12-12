package server

import (
	"context"
	"net/http"
)

type CurrentUser struct {
	ID    string
	Email string
	Role  string
}

const userKey contextKey = "user"

func withUser(ctx context.Context, user CurrentUser) context.Context {
	return context.WithValue(ctx, userKey, user)
}

func currentUser(r *http.Request) CurrentUser {
	user, _ := r.Context().Value(userKey).(CurrentUser)
	return user
}
