### Go Worker — Integração de Estoque

O Gennus 2.0 possui um Worker desenvolvido em **Go**, responsável por processar eventos JSON e encaminhar movimentações de estoque ao Laravel por uma API interna autenticada.

A implementação inclui Worker Pool concorrente, rate limiting, retries com backoff exponencial, idempotência por UUID e Graceful Shutdown com tratamento de SIGINT/SIGTERM.

Os testes de integração, concorrência, Race Detector, drenagem de eventos pendentes e encerramento com timeout foram validados em ambiente de desenvolvimento.

**Limitação atual:** a entrada utiliza `stdin`, sem fila persistente ou recuperação automática de eventos após desligamentos abruptos. A solução ainda não oferece garantia de entrega durável.

Documentação completa: [Go Worker](services/go-worker/README.md).