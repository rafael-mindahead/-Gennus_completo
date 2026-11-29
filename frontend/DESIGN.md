# Gennus 2.0 — Design System de implementação

## Direção criativa
**Centro operacional violeta.** Dark mode premium, com tom de observabilidade e clareza, preservando o DNA preto/roxo de \`docs/DESIGN_SYSTEM.md\`. O Gennus é uma ferramenta de **Operate**: a interface deve reduzir esforço cognitivo, não disputar atenção com os dados.

## Paleta e tipografia
O arquivo \`src/styles.css\` é a única fonte de tokens. Fundo \`#09090d\`, sidebar \`#0d0d13\`, superfícies \`#12121a\` e \`#181822\`, bordas \`#262633\`; texto \`#f6f4fc\`, secundário \`#a6a4ba\`, acento primário \`#b58af7\`, hover \`#cbadff\`, positivo \`#7fdcba\`, aviso \`#f3be82\`, perigo \`#f79a9c\`. Space Grotesk para marca/títulos/KPIs, Inter para leitura técnica.

## Sistema de componentes
Sidebar, workspace switcher passivo, topbar, Profile, PageHeader, Panel, Button, Badge, StateBlock, Field, ConfirmDialog, Pager, tabela responsiva. Raios 8/11/16 px. Ícones Lucide, tamanho 17–21 px. Foco de teclado visível, ícones com nomes acessíveis, estados com texto.

## Composições
- Login: duas colunas com painel tipográfico expressivo, formulário sem distrações e mensagem de sessão segura.
- Dashboard: hero orientador estático, 3 KPIs agregados do Laravel, grupos de contagem por unidade e categoria; sem vendas/financeiro/saúde IoT fictícios.
- Catálogo: busca/filtro/ordenação no servidor, tabela com rolagem interna e ações por capacidade.
- Detalhe/edição: painel principal para formulário e quadro lateral explicativo; estoque na edição é apenas referência.
- Equipe: controles de gestão somente admin, confirmação antes de mutações.

## Regras de UX
Loading, vazio, erro, 401, 403, 419, 422, 429 e resultado não confirmado têm mensagens distintas. Não reenviar mutações automaticamente. Esconder campos comerciais de leitor enquanto a política específica não estiver homologada (backend também filtra os contratos de leitura). Nunca interpretar um número ausente como zero.

## Layout e responsividade
Breakpoints 1180, 980, 760 e 520 px. Sidebar vira drawer em mobile. Tabela rola internamente. Testes de referência: 360, 768, 1024, 1440 px. Respeitar \`prefers-reduced-motion\`.

## QA de design
Usar fluxo Impeccable: revisar contexto → critique / audit → polish → teste visual. Aplicar critérios taste-skill: direção consistente, hierarquia de informação, funcionalidade real, densidade adequada. Verificar responsividade com Playwright CLI, sem afirmar homologação baseada apenas em revisão estática.

## Comportamentos proibidos
Inventar números operacionais; exibir token interno do Worker; usar o frontend para calcular saldo; conceder permissão com base só em texto; mandar estoque ajustado em um simples PUT/POST de produto; cruzar saldos de unidades distintas em um total único.
