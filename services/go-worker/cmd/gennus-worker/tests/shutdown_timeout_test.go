package tests

import (
	"bytes"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

func TestSIGTERMExcedePrazo(t *testing.T) {
	binario := filepath.Join(t.TempDir(), "gennus-worker")

	build := exec.Command("go", "build", "-o", binario, "..")
	if saida, err := build.CombinedOutput(); err != nil {
		t.Fatalf("Build falhou: %v\n%s", err, saida)
	}

	iniciou := make(chan struct{}, 1)
	liberar := make(chan struct{})

	servidor := httptest.NewServer(http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/api/internal/v1/estoque/movimentacoes" {
				http.NotFound(w, r)
				return
			}

			select {
			case iniciou <- struct{}{}:
			default:
			}

			// Simula resposta HTTP bloqueada.
			<-liberar

			w.WriteHeader(http.StatusCreated)
		},
	))
	defer servidor.Close()
	defer close(liberar)

	comando := exec.Command(binario)
	comando.Env = append(
		os.Environ(),
		"GENNUS_INTEGRATION_URL="+servidor.URL,
		"GENNUS_INTEGRATION_TOKEN=token-teste",
		"GENNUS_SHUTDOWN_TIMEOUT=300ms",
	)

	var stderr bytes.Buffer
	comando.Stderr = &stderr

	stdin, err := comando.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	defer stdin.Close()

	if err := comando.Start(); err != nil {
		t.Fatal(err)
	}
	defer comando.Process.Kill()

	terminou := make(chan error, 1)
	go func() {
		terminou <- comando.Wait()
	}()

	evento := `{"evento_id":"550e8400-e29b-41d4-a716-446655440099","dispositivo_id":1,"codigo_barras":"7890000000047","quantidade_delta":5}`

	if _, err := fmt.Fprintln(stdin, evento); err != nil {
		t.Fatal(err)
	}

	// Garante que o HTTP realmente começou.
	select {
	case <-iniciou:
	case <-time.After(5 * time.Second):
		t.Fatal("Requisicao nao foi iniciada")
	}

	inicioShutdown := time.Now()

	if err := comando.Process.Signal(syscall.SIGTERM); err != nil {
		t.Fatal(err)
	}

	select {
	case err := <-terminou:
		var erroSaida *exec.ExitError

		if !errors.As(err, &erroSaida) {
			t.Fatalf("Esperado encerramento com erro, recebido: %v", err)
		}

		if erroSaida.ExitCode() != 1 {
			t.Fatalf("Esperado exit code 1, recebido %d", erroSaida.ExitCode())
		}

	case <-time.After(5 * time.Second):
		t.Fatal("Worker nao respeitou o prazo de shutdown")
	}

	duracao := time.Since(inicioShutdown)

	if duracao < 200*time.Millisecond {
		t.Fatalf("Worker encerrou cedo demais: %v", duracao)
	}

	if !strings.Contains(stderr.String(), "prazo de shutdown excedido") {
		t.Fatalf("Mensagem de timeout nao encontrada:\n%s", stderr.String())
	}
}
