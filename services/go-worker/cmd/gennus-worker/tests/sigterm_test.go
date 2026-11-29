package tests

import (
	"bytes"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"
)

func TestSIGTERMAguardaRequisicaoEmAndamento(t *testing.T) {
	binario := filepath.Join(t.TempDir(), "gennus-worker")

	build := exec.Command("go", "build", "-o", binario, "..")

	if saida, err := build.CombinedOutput(); err != nil {
		t.Fatalf("Build falhou: %v\n%s", err, saida)
	}

	iniciou := make(chan struct{}, 1)
	liberar := make(chan struct{})
	var once sync.Once

	soltar := func() {
		once.Do(func() { close(liberar) })
	}
	defer soltar()

	servidor := httptest.NewServer(http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/api/internal/v1/estoque/movimentacoes" {
				http.NotFound(w, r)
				return
			}

			iniciou <- struct{}{}
			<-liberar

			w.WriteHeader(http.StatusCreated)
		},
	))
	defer servidor.Close()

	comando := exec.Command(binario)
	comando.Env = append(
		os.Environ(),
		"GENNUS_INTEGRATION_URL="+servidor.URL,
		"GENNUS_INTEGRATION_TOKEN=token-teste",
	)

	var stdout, stderr bytes.Buffer
	comando.Stdout = &stdout
	comando.Stderr = &stderr

	entrada, err := comando.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	defer entrada.Close()

	if err := comando.Start(); err != nil {
		t.Fatal(err)
	}
	defer comando.Process.Kill()

	terminou := make(chan error, 1)
	go func() {
		terminou <- comando.Wait()
	}()

	evento := `{"evento_id":"550e8400-e29b-41d4-a716-446655440000","dispositivo_id":1,"codigo_barras":"7890000000047","quantidade_delta":5}`

	if _, err := fmt.Fprintln(entrada, evento); err != nil {
		t.Fatal(err)
	}

	select {
	case <-iniciou:
		// Requisicao chegou e esta bloqueada.
	case <-time.After(5 * time.Second):
		t.Fatal("Worker nao enviou a requisicao")
	}

	if err := comando.Process.Signal(syscall.SIGTERM); err != nil {
		t.Fatal(err)
	}

	select {
	case err := <-terminou:
		t.Fatalf("Worker encerrou antes da resposta: %v", err)
	case <-time.After(200 * time.Millisecond):
		// Correto: aguardou a resposta.
	}

	soltar()

	select {
	case err := <-terminou:
		if err != nil {
			t.Fatalf("Worker encerrou com erro: %v\n%s", err, stderr.String())
		}

	case <-time.After(5 * time.Second):
		t.Fatal("Worker nao encerrou apos a resposta")
	}

	if !strings.Contains(stdout.String(), "processado: HTTP 201") {
		t.Fatalf("Resultado nao confirmado: %s", stdout.String())
	}
}
