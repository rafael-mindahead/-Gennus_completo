package tests

import (
	"context"
	"net/http"
	"testing"
	"time"

	"github.com/rafael-mindahead/-Gennus_completo/services/go-worker/internal/laravel"
	"github.com/rafael-mindahead/-Gennus_completo/services/go-worker/internal/worker"
)

type clienteDrenagem struct {
	iniciados chan string
	liberar   chan struct{}
}

func (c *clienteDrenagem) EnviarComRetry(
	ctx context.Context,
	evento laravel.Evento,
	_ laravel.PoliticaRetry,
) (int, error) {
	select {
	case c.iniciados <- evento.EventoID:
	case <-ctx.Done():
		return 0, ctx.Err()
	}

	select {
	case <-c.liberar:
		return http.StatusCreated, nil
	case <-ctx.Done():
		return 0, ctx.Err()
	}
}

func TestPoolDrenaEventosPendentes(t *testing.T) {
	cliente := &clienteDrenagem{
		iniciados: make(chan string, 3),
		liberar:   make(chan struct{}, 3),
	}
	defer close(cliente.liberar)

	pool, err := worker.NovoPool(
		cliente,
		2,
		laravel.PoliticaRetry{MaxTentativas: 3},
	)
	if err != nil {
		t.Fatal(err)
	}

	eventos := make(chan laravel.Evento, 3)

	for _, id := range []string{
		"550e8400-e29b-41d4-a716-446655440001",
		"550e8400-e29b-41d4-a716-446655440002",
		"550e8400-e29b-41d4-a716-446655440003",
	} {
		eventos <- laravel.Evento{
			EventoID:        id,
			DispositivoID:   1,
			CodigoBarras:    "7890000000047",
			QuantidadeDelta: 1,
		}
	}
	close(eventos)

	resultados := pool.Processar(context.Background(), eventos)

	// Dois workers iniciam e ficam bloqueados.
	for i := 0; i < 2; i++ {
		select {
		case <-cliente.iniciados:
		case <-time.After(3 * time.Second):
			t.Fatal("Dois workers nao iniciaram")
		}
	}

	// Libera as respostas, permitindo drenar a fila.
	for i := 0; i < 3; i++ {
		cliente.liberar <- struct{}{}
	}

	confirmados := make(map[string]bool)

	for i := 0; i < 3; i++ {
		select {
		case resultado, ok := <-resultados:
			if !ok {
				t.Fatal("Pool encerrou antes de processar todos os eventos")
			}
			if resultado.Err != nil {
				t.Fatal(resultado.Err)
			}
			if resultado.Codigo != http.StatusCreated {
				t.Fatalf("HTTP inesperado: %d", resultado.Codigo)
			}
			confirmados[resultado.Evento.EventoID] = true

		case <-time.After(3 * time.Second):
			t.Fatal("Timeout aguardando eventos pendentes")
		}
	}

	if len(confirmados) != 3 {
		t.Fatalf("Esperados 3 eventos distintos, recebidos %d", len(confirmados))
	}
}
