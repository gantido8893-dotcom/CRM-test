package auth

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"
)

type Claims struct {
	Subject string
	Email   string
	Role    string
}

type Verifier struct {
	keyfunc jwt.Keyfunc
}

func NewVerifier(ctx context.Context, jwksURL, hmacSecret string) (*Verifier, error) {
	if jwksURL != "" {
		k, err := keyfunc.NewDefaultCtx(ctx, []string{jwksURL})
		if err != nil {
			return nil, fmt.Errorf("load jwks: %w", err)
		}
		return &Verifier{keyfunc: k.Keyfunc}, nil
	}

	if hmacSecret == "" {
		return nil, errors.New("no jwks url or jwt secret provided")
	}

	return &Verifier{
		keyfunc: func(token *jwt.Token) (any, error) {
			return []byte(hmacSecret), nil
		},
	}, nil
}

func (v *Verifier) Verify(tokenString string) (*Claims, error) {
	tokenString = strings.TrimSpace(tokenString)
	if tokenString == "" {
		return nil, errors.New("missing token")
	}

	token, err := jwt.Parse(tokenString, v.keyfunc)
	if err != nil {
		return nil, err
	}
	if !token.Valid {
		return nil, errors.New("invalid token")
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return nil, errors.New("invalid claims")
	}

	subject, _ := claims["sub"].(string)
	email, _ := claims["email"].(string)
	role, _ := claims["role"].(string)

	return &Claims{Subject: subject, Email: email, Role: role}, nil
}
