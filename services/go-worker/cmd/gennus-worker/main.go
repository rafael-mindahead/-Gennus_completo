package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/rafael-mindahead/-Gennus_completo/services/go-worker/internal/laravel"
	"github.com/rafael-mindahead/-Gennus_completo/services/go-worker/internal/worker"
)

func main() {
	if err := executar(); err != nil {
		fmt.Fprintln(os.Stderr, "Erro:", err)
		os.Exit(1)
	}
}
func executar() error {
	url := os.Getenv("GENNUS_INTEGRATION_URL")
	token := os.Getenv("GENNUS_INTEGRATION_TOKEN")
	prazoShutdown := 25 * time.Second
	if valor := os.Getenv("GENNUS_SHUTDOWN_TIMEOUT"); valor != "" {
		prazo, err := time.ParseDuration(valor)
		if err != nil || prazo <= 0 {
			return fmt.Errorf("GENNUS_SHUTDOWN_TIMEOUT invalido: %q", valor)
		}
		prazoShutdown = prazo
	}
	sinais := make(chan os.Signal, 1)
	signal.Notify(sinais, os.Interrupt, syscall.SIGTERM)
	defer signal.Stop(sinais)
	pararLeitura := make(chan struct{})
	processamentoFinalizado := make(chan struct{})
	defer close(processamentoFinalizado)
	go func() {
		select {
		case sinal := <-sinais:
			fmt.Fprintf(os.Stderr, "Sinal %v recebido. Aguardando encerramento...\n", sinal)
			close(pararLeitura)
			limite := time.NewTimer(prazoShutdown)
			defer limite.Stop()
			select {
			case <-processamentoFinalizado:
				fmt.Fprintln(os.Stderr, "Worker encerrado dentro do prazo")
			case <-limite.C:
				fmt.Fprintln(os.Stderr, "ERRO: prazo de shutdown excedido. Eventos podem estar sem confirmacao.")
				os.Exit(1)
			}
		case <-processamentoFinalizado:
			return
		}
	}()
	if url == "" || token == "" {
		return fmt.Errorf("URL e token de integracao obrigatorios")
	}
	limitador, err := laravel.NovoLimitadorTaxa(time.Second)
	if err != nil {
		return err
	}
	cliente := laravel.NovoClienteComLimitador(url, token, nil, limitador)
	Pool, err := worker.NovoPool(cliente, 2, laravel.PoliticaRetry{MaxTentativas: 3, EsperaInicial: 200 * time.Millisecond, EsperaMaxima: 2 * time.Second})
	if err != nil {
		return err
	}
	entrada := make(chan laravel.Evento)
	eventos := make(chan laravel.Evento, 1)
	errosLeitura := make(chan error, 1)
	//Resposavel apenas pela leitura do stdin
	go func() {
		defer close(entrada)
		decoder := json.NewDecoder(os.Stdin)
		for {
			var evento laravel.Evento
			err := decoder.Decode(&evento)
			if errors.Is(err, io.EOF) {
				return
			}
			if err != nil {
				select {
				case <-pararLeitura:
				case errosLeitura <- fmt.Errorf("erro ao ler Json: %w", err):
				}
				return
			}
			select {
			case <-pararLeitura:
				return
			case entrada <- evento:
			}
		}
	}()
	// controla a entrega dos eventos ao Worker pool
	go func() {
		defer close(eventos)
		for {
			select {
			case <-pararLeitura:
				return
			case evento, ok := <-entrada:
				if !ok {
					return
				}
				eventos <- evento
			}
		}
	}()

	var erroProcessamento error
	for resultado := range Pool.Processar(context.Background(), eventos) {
		if resultado.Err != nil {
			fmt.Fprintf(os.Stderr, "Evento %s sem confimacao: %v\n", resultado.Evento.EventoID, resultado.Err)
			if erroProcessamento == nil {
				erroProcessamento = resultado.Err
			}
			continue
		}
		fmt.Printf(
			"Evento %s processado: HTTP %d\n",
			resultado.Evento.EventoID,
			resultado.Codigo,
		)
	}
	// Verifica se houve erro na leitura dos eventos.
	select {
	case err := <-errosLeitura:
		return err
	default:
	}
	return erroProcessamento
}
