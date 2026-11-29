package tests

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	laravel "github.com/rafael-mindahead/-Gennus_completo/services/go-worker/internal/laravel"
)

func TestRetryRespostaPerdidaNaoDuplicaEvento(t *testing.T) {
	var mu sync.Mutex
	var tentativas int
	var saldo int
	processados := make(map[string]bool)

	servidor := httptest.NewServer(http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			var evento laravel.Evento

			if err := json.NewDecoder(r.Body).Decode(&evento); err != nil {
				http.Error(w, "JSON invalido", http.StatusBadRequest)
				return
			}

			mu.Lock()
			tentativas++
			primeira := tentativas == 1

			if !processados[evento.EventoID] {
				processados[evento.EventoID] = true
				saldo += evento.QuantidadeDelta
			}
			mu.Unlock()

			if primeira {
				hijacker, ok := w.(http.Hijacker)
				if !ok {
					http.Error(w, "Hijack indisponivel", 500)
					return
				}

				conn, _, err := hijacker.Hijack()
				if err != nil {
					return
				}
				conn.Close()
				return
			}

			w.WriteHeader(http.StatusOK)
		},
	))
	defer servidor.Close()

	cliente := laravel.NovoCliente(
		servidor.URL,
		"token-de-teste",
		servidor.Client(),
	)

	evento := laravel.Evento{
		EventoID:        "550e8400-e29b-41d4-a716-446655440000",
		DispositivoID:   1,
		CodigoBarras:    "7890000000047",
		QuantidadeDelta: 5,
	}

	codigo, err := cliente.EnviarComRetry(
		context.Background(),
		evento,
		laravel.PoliticaRetry{
			MaxTentativas: 2,
			EsperaInicial: time.Millisecond,
			EsperaMaxima:  10 * time.Millisecond,
		},
	)

	if err != nil {
		t.Fatalf("Esperava recuperacao: %v", err)
	}

	if codigo != http.StatusOK {
		t.Fatalf("Esperava HTTP 200, recebeu %d", codigo)
	}

	mu.Lock()
	defer mu.Unlock()

	if tentativas != 2 {
		t.Errorf("Esperava 2 tentativas, recebeu %d", tentativas)
	}

	if saldo != 5 {
		t.Errorf("Estoque duplicado: saldo = %d", saldo)
	}

	if len(processados) != 1 {
		t.Errorf("Esperava 1 UUID, recebeu %d", len(processados))
	}
}
