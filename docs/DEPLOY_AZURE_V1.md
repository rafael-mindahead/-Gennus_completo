# Gennus V1 — publicação na Microsoft Azure (homologação)

Escopo: **React/Vite + Nginx + PHP 8.4-FPM + Laravel 13** em uma imagem imutável,
e **Azure Database for MySQL Flexible Server** externo. Não inclui Kafka, Redis,
PostgreSQL, ESP32, nem as versões V2–V6.

## Estado de liberação

- `develop/gennus-2` -> PR #3 em draft. `main` só recebe o código após
  `Frontend quality gates`, `Gennus Backend Checks`,
  `Full-stack browser homologation` e `Production image smoke` verdes.
- A publicação **não é automática**. O workflow `Azure V1 - manual release`
  exige `main`, confirmação `DEPLOY` e ambiente protegido `azure-staging`.
- O nome e os IDs de recursos pertencem à sua assinatura; nunca registre
  valores confidenciais no repositório.

## 1. Provisionar serviços Azure

Use a mesma região disponível para o Container Apps Environment e o MySQL.
Para uma primeira homologação, configure inicialmente **uma réplica**.

1. Crie um Resource Group dedicado (por exemplo, `rg-gennus-v1-hml`).
2. Crie um Azure Container Registry (ACR) privado, com nome global exclusivo.
3. Crie um Container Apps Environment e um Container App com:
   - nome de sua escolha (por exemplo, `gennus-v1-hml`);
   - **ingress externo HTTPS**, `allowInsecure=false`, **target port 8080**;
   - mínimo 1 e máximo 1 réplica na homologação;
   - identidade gerenciada habilitada, com `AcrPull` no ACR;
   - imagem inicial de exemplo, apenas até a primeira publicação.
4. Provisione um **Azure Database for MySQL Flexible Server** e banco `gennus_v2`.
   Use TLS, backup automático e conta própria com permissões adequadas.
   Prefira conectividade privada/VNet. Se usar acesso público para a primeira
   homologação, restrinja o firewall ao necessário; **não abra a internet toda**.
5. Configure o Container App para puxar imagens do ACR usando identidade
   gerenciada, sem senha de administrador do Registry.

Guia oficial: https://learn.microsoft.com/azure/container-apps/get-started

## 2. Configurar ambiente e segredos do Container App

No Azure Portal, em **Containers > Environment variables / Secrets**,
configure:

| Variável | Valor/fonte |
|---|---|
| `APP_NAME` | `Gennus` |
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` |
| `APP_URL` | `https://<fqdn-do-container-app>` |
| `APP_KEY` | **Segredo persistente** com `base64:` e 32 bytes aleatórios (Laravel) |
| `DB_CONNECTION` | `mysql` |
| `DB_HOST` | FQDN do Azure Database for MySQL |
| `DB_PORT` | `3306` |
| `DB_DATABASE` | `gennus_v2` |
| `DB_USERNAME` | Usuário criado no MySQL |
| `DB_PASSWORD` | **Segredo**, nunca embutir na imagem |
| `DB_URL` | Omitir, para não sobrescrever os campos DB_* |
| `MYSQL_ATTR_SSL_CA` | `/etc/ssl/certs/ca-certificates.crt` (CA do sistema, validar cadeia TLS do servidor) |
| `SESSION_DRIVER` | `database` |
| `SESSION_SECURE_COOKIE` | `true` |
| `SESSION_HTTP_ONLY` | `true` |
| `SESSION_SAME_SITE` | `lax` |
| `CACHE_STORE` | `database` |
| `QUEUE_CONNECTION` | `sync` |
| `LOG_CHANNEL` | `stderr` |
| `GENNUS_SCHEDULER` | `true` SOMENTE com uma réplica; em escala maior, criar job separado |

**Importante:** não regenere `APP_KEY` ao recriar o contêiner. Isso invalida
cookies, sessões e dados cifrados. Configure o segredo no Azure, não no Git.

O primeiro banco precisa das migrations **antes de liberar tráfego real**.
Execute uma vez `php artisan migrate --force` em um contêiner que use os mesmos
segredos e o mesmo MySQL (por exemplo, com `az containerapp exec` após a
primeira revisão). No primeiro deploy, o endpoint `/up` pode passar antes
de o banco estar migrado; confira `/php/csrf.php` e login depois da migration.

Primeiro administrador: execute `php artisan gennus:bootstrap-admin` em um
terminal interativo no contêiner (a rotina pede nome, e-mail e senha).
**Não** armazene a senha inicial em GH Actions nem a passe na linha de comando.

## 3. Identidade OIDC GitHub → Azure

No GitHub, crie o ambiente protegido `azure-staging` e restrinja a branch
`main`. Configure a identidade federada no Microsoft Entra ID com o subject:

`repo:rafael-mindahead/-Gennus_completo:environment:azure-staging`

Configure os **secrets** do ambiente do GitHub:

- `AZURE_CLIENT_ID` — App registration / managed identity autorizada
- `AZURE_TENANT_ID`
- `AZURE_SUBSCRIPTION_ID`

Configure as **variables** do ambiente:

- `AZURE_RESOURCE_GROUP`
- `AZURE_ACR_NAME` (somente nome, sem `.azurecr.io`)
- `AZURE_CONTAINER_APP_NAME`

A identidade GitHub precisa de permissão para publicar no ACR (`AcrPush`)
e atualizar o Container App no Resource Group; conceda apenas o necessário.
A identidade **do Container App** é outra e recebe `AcrPull` no ACR.

## 4. Executar deploy

1. Aguarde os quatro checks de PR ficarem verdes.
2. Revise o PR #3 e faça merge em `main` apenas depois da homologação.
3. Em GitHub > Actions, escolha `Azure V1 - manual release`.
4. Selecione a branch `main`, digite `DEPLOY`, e aprove o ambiente protegido
   quando solicitado.
5. O workflow compila a imagem de produção, usa tag imutável do SHA, publica
   no ACR, atualiza o Container App e verifica `https://<fqdn>/up`.
6. Execute migration e bootstrap-admin se for a primeira implantação;
   confira login, CRUD de produtos, permissões e logout **manualmente**
   depois da configuração do banco.

Não copie o banco de desenvolvimento para o ambiente público.

## 5. Verificar e reverter

- `GET /up` deve retornar HTTP 200 (sonda do Laravel).
- `GET /login` deve servir o HTML do React.
- `GET /php/valida_sessao.php` sem cookie deve retornar 401 JSON.
- Login e criação de produto só são considerados aprovados **após**
  verificar persistência no MySQL.

O Azure Container Apps preserva revisões. Se a revisão nova falhar,
restabeleça o tráfego da revisão anterior no Portal; nunca reverta migrations
destrutivas sem backup/plano de reversão.

## Custos e limites desta V1

Azure Container Apps, Container Registry, logs e MySQL Flexible Server podem
gerar cobranças mesmo sem tráfego (principalmente o banco). Configure
**Cost Management > Budgets** e alertas antes de criar recursos.
Esta configuração é adequada para **homologação/MVP de uma réplica**.
Antes de produção com mais tráfego: medir 10 mil produtos, revisar
índices/`EXPLAIN`, executar auditoria WCAG, validar TLS e redes privadas,
migrar scheduler para job isolado e definir recuperação de desastres.

Documentação oficial:
- https://learn.microsoft.com/en-us/azure/container-apps/github-actions
- https://learn.microsoft.com/en-us/azure/container-apps/environment-variables
- https://learn.microsoft.com/en-us/azure/container-apps/health-probes
- https://learn.microsoft.com/en-us/azure/mysql/flexible-server/
