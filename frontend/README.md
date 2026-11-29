# Gennus 2.0 · Frontend React

Implementação da ERS frontend v0.2 na branch \`develop/gennus-2\`, preservando a \`main\`.

## Stack
React 19, TypeScript strict, Vite 8, React Router 7, TanStack Query 5, React Hook Form + Zod, ícones Lucide e tokens CSS do Gennus. Sem dashboards fictícios.

## Iniciar com Docker Compose
Na raiz do repositório, configure \`backend/.env\` conforme README principal e execute:
\`\`\`bash
docker compose --env-file backend/.env up -d --build
\`\`\`
O serviço \`frontend\` instala dependências e executa \`npm run build\`; o Nginx serve \`frontend/dist\` na porta \`http://localhost:8082\`. Para reconstruir somente a UI:
\`\`\`bash
docker compose --env-file backend/.env run --rm frontend
\`\`\`
Nunca versionar o \`.env\`, \`dist/\` ou \`node_modules/\`.

## Desenvolvimento no Mac
Com o Laravel/Nginx da stack rodando:
\`\`\`bash
cd frontend
npm install
npm run dev
\`\`\`
Abra \`http://localhost:5173\`. Vite redireciona \`/php/*\` para \`http://localhost:8082\`. O navegador usa cookies da sessão no mesmo domínio do Vite graças ao proxy.

## Validações
\`\`\`bash
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
\`\`\`
A instalação de dependências gera \`package-lock.json\`: recomenda-se versioná-lo após validação no ambiente com rede para builds determinísticos.

## Rotas implementadas
\`/login\`, \`/dashboard\`, \`/produtos\`, \`/produtos/novo\`, \`/produtos/:id\`, \`/usuarios\`, \`/usuarios/novo\`, \`/conta\` e tratamento de URLs desconhecidas. Os módulos P1/P2 aparecem somente como roadmap desabilitado.

## Endpoints
- \`GET /php/csrf.php\`, \`POST /php/usuario_login.php\`, \`GET /php/valida_sessao.php\`, \`POST /php/cliente_logoff.php\`
- \`GET /php/dashboard_resumo.php\` (B12, novo)
- \`GET /php/produtos_paginados.php\` (B08, novo)
- \`GET /php/produto_get.php?id=\`, \`POST /php/produto_novo.php\`, \`POST /php/produto_alterar.php?id=\`, \`POST /php/produto_excluir.php?id=\`
- \`GET /php/usuarios_get.php\` e POSTs administrativos existentes.

O cliente HTTP envia \`Accept: application/json\`, usa cookies de sessão same-origin e \`X-CSRF-TOKEN\` nas mutações. Em 419 obtém token novo, mas não reenviará operações automaticamente. O frontend não chama o endpoint interno de estoque.

## Limitações para homologação
A política definitiva de visibilidade de custo/preço depende de decisão de negócio; a implementação oculta esses campos de leitores. A lista de arquivados, histórico de estoque, auditoria e ajustes manuais requerem APIs P1. Testar com 10 mil produtos, 3 navegadores, WCAG 2.2 AA e CI real antes de declarar pronta para produção.

Referências: \`frontend/PRODUCT.md\`, \`frontend/DESIGN.md\`, \`docs/DESIGN_SYSTEM.md\`.
