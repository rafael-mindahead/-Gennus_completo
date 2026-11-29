# Gennus 2.0 · Frontend React

Frontend operacional baseado na **ERS v0.2**, em desenvolvimento na branch `develop/gennus-2`. A `main` permanece independente até a homologação.

## Stack
React 19, TypeScript strict, Vite 8, React Router 7, TanStack Query 5, React Hook Form + Zod, Lucide e tokens CSS próprios do Gennus.

## Iniciar com Docker Compose
Na raiz do repositório, com `backend/.env` configurado:

```bash
docker compose --env-file backend/.env up -d --build
docker compose --env-file backend/.env exec app php artisan migrate
```

O Compose compila o frontend e o Nginx disponibiliza `http://localhost:8082`. Para reconstruir somente a UI:

```bash
docker compose --env-file backend/.env run --rm frontend
```

Não use `docker compose down -v` no banco que deseja preservar. Nunca versione `backend/.env`, `dist/` ou `node_modules/`.

## Desenvolvimento local no Mac
Com Laravel e Nginx ativos:

```bash
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:5173`. O proxy do Vite encaminha `/php/*` ao Laravel em `http://localhost:8082`.

## Qualidade
```bash
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

Os testes padrão do Playwright usam **mocks** de contrato, portanto não demonstram integração com MySQL.

### Teste E2E com Laravel real (opt-in)
Com a stack em execução e uma conta administradora de **ambiente local de testes**, configure as variáveis de ambiente de forma privada:

- `GENNUS_E2E_BASE_URL=http://127.0.0.1:8082`
- `GENNUS_E2E_ADMIN_EMAIL`
- `GENNUS_E2E_ADMIN_PASSWORD`

Então execute `npm run test:e2e -- --grep "login e logout reais"`. Sem essas variáveis, o teste real é ignorado pelo Playwright. Não inclua credenciais no código, em logs, em capturas de tela ou em commits. Esse cenário cobre login, capacidades da sessão e logout com renovação de CSRF; não substitui testes de escrita no banco isolado.

## Funcionalidades V1
Login/logout, sessão, dashboard com agregados do Laravel, catálogo paginado, cadastro/edição/arquivamento de produtos, consulta de saldo, gestão de usuários autorizada, dados da conta e estados de carregamento/falha.

### Contratos HTTP
- Sessão: `GET /php/csrf.php`, `POST /php/usuario_login.php`, `GET /php/valida_sessao.php`, `POST /php/cliente_logoff.php`
- Dashboard: `GET /php/dashboard_resumo.php`
- Catálogo: `GET /php/produtos_paginados.php`, além de consultas e mutações `/php/produto_*.php`
- Gestão de usuários: `GET /php/usuarios_get.php` e POSTs administrativos existentes

O cliente utiliza cookies `same-origin` e `X-CSRF-TOKEN`. **Após login, o token CSRF anônimo é descartado** e um novo token é obtido antes da próxima mutação. Falhas 419 não disparam reenvio automático. O navegador nunca usa o token interno do Go Worker.

## Limitações antes da homologação
- **Dependências reproduzíveis:** gerar e versionar o `package-lock.json` com `npm install` no ambiente com acesso ao registry e depois trocar o workflow para `npm ci`. Enquanto o lockfile não estiver no Git, o build ainda não é determinístico.
- **Validação em escala:** executar benchmark com 10 mil produtos, analisar `EXPLAIN` das consultas `LIKE`, tempos de resposta e Web Vitals. Ainda não há resultados certificados.
- **Acessibilidade e navegadores:** auditar WCAG 2.2 AA e Chrome, Firefox, Safari em 360/768/1024/1440 px.
- **Formulários:** confirmação de saída via botões locais e aviso ao recarregar/fechar; o bloqueio completo de toda navegação interna ainda requer integração de guarda de rota.
- **Escopo futuro:** arquivados, auditoria, histórico de estoque, ajustes manuais, vendas e financeiro dependem de contratos P1/P2.

Referências: `frontend/PRODUCT.md`, `frontend/DESIGN.md` e `docs/DESIGN_SYSTEM.md`.
