package tests

import (
	"context"
	"crypto/rand"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"testing"

	laravel "github.com/rafael-mindahead/-Gennus_completo/services/go-worker/internal/laravel"
)

func TestIntegracaoLaravelReal(t *testing.T) {
	endereco := os.Getenv("GENNUS_INTEGRATION_URL")
	token := os.Getenv("GENNUS_INTEGRATION_TOKEN")

	if endereco == "" && token == "" {
		t.Skip("Integracao real nao configurada")
	}

	if endereco == "" || token == "" {
		t.Fatal("Configure URL e token de integracao")
	}

	// Impede uso acidental contra servidores externos.
	destino, err := url.Parse(endereco)
	if err != nil {
		t.Fatal(err)
	}

	host := destino.Hostname()

	if destino.Scheme != "http" ||
		(host != "127.0.0.1" && host != "localhost") ||
		destino.Port() != "8083" {
		t.Fatal("Use somente o Laravel local na porta 8083")
	}

	cliente := laravel.NovoCliente(
		endereco,
		token,
		nil,
	)

	// Gera um UUID novo para cada execucao.
	var bytesUUID [16]byte

	if _, err := rand.Read(bytesUUID[:]); err != nil {
		t.Fatal(err)
	}

	bytesUUID[6] = (bytesUUID[6] & 0x0f) | 0x40
	bytesUUID[8] = (bytesUUID[8] & 0x3f) | 0x80

	uuid := fmt.Sprintf(
		"%x-%x-%x-%x-%x",
		bytesUUID[0:4],
		bytesUUID[4:6],
		bytesUUID[6:8],
		bytesUUID[8:10],
		bytesUUID[10:16],
	)

	evento := laravel.Evento{
		EventoID:        uuid,
		DispositivoID:   1,
		CodigoBarras:    "7890000000047",
		QuantidadeDelta: 5,
	}

	// Primeira requisicao: evento novo.
	codigo, err := cliente.Enviar(
		context.Background(),
		evento,
	)

	if err != nil {
		t.Fatalf(
			"Primeiro envio falhou: HTTP %d: %v",
			codigo, err,
		)
	}

	if codigo != http.StatusCreated {
		t.Fatalf("Esperava 201, recebeu %d", codigo)
	}

	// Segunda requisicao: mesmo UUID.
	codigo, err = cliente.Enviar(
		context.Background(),
		evento,
	)

	if err != nil {
		t.Fatalf(
			"Reenvio falhou: HTTP %d: %v",
			codigo, err,
		)
	}

	if codigo != http.StatusOK {
		t.Fatalf("Esperava 200, recebeu %d", codigo)
	}

	t.Logf("Evento registrado: %s", uuid)
	t.Log("Reenvio idempotente confirmado")
}
