# GENNUS 2.0 — Contexto do produto

## Objetivo
Interface operacional do ERP Gennus 2.0. O navegador consulta a autoridade Laravel para autenticação, autorização e dados. O MySQL persiste transações e estoque; o Go Worker acessa apenas API interna.

## Usuários
- **Leitor**: dashboard e consulta de produto/saldo.
- **Operador**: leitor + gestão do catálogo.
- **Administrador**: operador + gestão da equipe; arquivados/auditoria dependem de contratos P1.

As capacidades são retornadas pelos Gates no endpoint \`/php/valida_sessao.php\`; o frontend não calcula papéis a partir de nomes ou perfis por conta própria.

## Valor entregue na V1
Login e logout; navegação privada; dashboard operacional com agregados reais; catálogo com busca e paginação do servidor; cadastro, edição e arquivamento de produto; consulta de saldo; listagem, cadastro e gestão de funcionários para administradores; conta e estados de falha.

## Fora de escopo
Vendas, BI, clientes, financeiro, predições, ajuste manual de estoque, histórico de movimentações, auditoria e restauração de produtos. Não exibir dados fictícios para esses módulos.

## Contexto técnico
React + TypeScript + Vite 8; React Router, TanStack Query, React Hook Form e Zod. Mesmo domínio do Nginx no Docker; Vite proxy apenas em desenvolvimento local. \`/php/*\` usa sessão cookie e CSRF; a rota interna \`/api/internal/v1/estoque/movimentacoes\` nunca é chamada pela UI.

## Evidências e limites
ERS-GENNUS-FRONTEND-002 v0.2 (29/11/2026); docs/DESIGN_SYSTEM.md; código Laravel na branch develop/gennus-2. Metas p95/Web Vitals e escala de 10 mil produtos requerem medição, não são resultados certificados desta versão.
