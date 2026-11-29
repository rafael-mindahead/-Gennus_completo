package laravel

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"time"
)

// PoliticaRetry define quantas vezes tentar
// e quanto esperar entre cada tentativa\
type PoliticaRetry struct {
	MaxTentativas int
	EsperaInicial time.Duration
	EsperaMaxima  time.Duration
}

// EnviarComRetry envia um evento para o laravel, repetindo a requisicao caso ocorra um erro temporario
func (c *Cliente) EnviarComRetry(ctx context.Context, evento Evento, politica PoliticaRetry) (int, error) {
	if politica.MaxTentativas < 1 || politica.EsperaInicial < 0 || politica.EsperaMaxima < politica.EsperaInicial {
		return 0, fmt.Errorf("politica de retry invalida")
	}
	espera := politica.EsperaInicial
	for tentativa := 1; ; tentativa++ {
		// Interrompe a repeticao se o contexto for cancelado
		if err := ctx.Err(); err != nil {
			return 0, err
		}
		// mantem o mesmo evento e o mesmo UUID
		codigo, err := c.Enviar(ctx, evento)
		if err == nil {
			return codigo, nil
		}
		if tentativa >= politica.MaxTentativas {
			return codigo, err
		}
		var erroHTTP *ErroHTTP
		var erroURL *url.Error
		temporario := false
		switch {
		case errors.As(err, &erroHTTP):
			temporario = erroHTTP.Temporario()

		case errors.As(err, &erroURL):
			temporario = !errors.Is(err, context.Canceled)
		}
		if !temporario {
			return codigo, err
		}
		if ctx.Err() != nil {
			return codigo, ctx.Err()
		}
		//espera sem impedir o cancelamento
		timer := time.NewTimer(espera)

		select {
		case <-ctx.Done():
			timer.Stop()
			return codigo, ctx.Err()
		case <-timer.C:
			//tempo de espera expirou, continu a repeticao
		}
		// Backoff exponencial limitado
		if espera >= politica.EsperaMaxima/2 {
			espera = politica.EsperaMaxima
		} else {
			espera *= 2
		}
	}
}
