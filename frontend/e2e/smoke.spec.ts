import { test, expect } from '@playwright/test'

test('login com sessão, dashboard agregado e catálogo real via contratos mockados', async ({ page }) => {
  let authenticated = false
  await page.route('**/php/csrf.php', route => route.fulfill({ json: { status: 'ok', data: { csrf_token: 'test-token' } } }))
  await page.route('**/php/usuario_login.php', route => {
    authenticated = true
    return route.fulfill({ json: { status: 'ok', data: { id: '1' } } })
  })
  await page.route('**/php/valida_sessao.php', route => authenticated
    ? route.fulfill({ json: { status: 'ok', data: { id: '1', nome: 'Pessoa Teste', email_corporativo: 'pessoa@example.test', perfil: 'operador', capacidades: ['produtos.visualizar', 'produtos.gravar', 'produtos.excluir'] } } })
    : route.fulfill({ status: 401, json: { status: 'nok', mensagem: 'Não autenticado', data: [] } }))
  await page.route('**/php/dashboard_resumo.php', route => route.fulfill({ json: { status: 'ok', data: { resumo: { produtos_ativos: 4, produtos_zerados: 1, fonte: 'produtos (MySQL)', atualizado_em: '2026-11-29T12:00:00Z' }, por_unidade: [{ unidade: 'un', total: 4, zerados: 1 }], por_categoria: [{ categoria: 'Teste', unidade: 'un', total: 4, zerados: 1 }] } } }))
  const catalogQueries: string[] = []
  await page.route('**/php/produtos_paginados.php**', route => {
    catalogQueries.push(route.request().url())
    return route.fulfill({ json: { status: 'ok', data: { produtos: [{ id: '42', nome: 'Teclado', categoria: 'Periféricos', unidade: 'un', custo: '100.00', preco: '130.00', estoque: '10.000', codigo_barras: '0001234567890' }], paginacao: { pagina_atual: 1, por_pagina: 20, total: 1, ultima_pagina: 1 } } } })
  })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: /Entre no seu workspace/i })).toBeVisible()
  await page.getByLabel('E-mail corporativo').fill('pessoa@example.test')
  await page.getByLabel('Senha', { exact: true }).fill('Senha123456')
  await page.getByRole('button', { name: /Entrar no Gennus/i }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByText('Contagem de produtos, não de unidades de estoque.', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Produtos', exact: true }).click()
  await expect(page.getByText('Teclado')).toBeVisible()
  await expect(page.getByText('0001234567890', { exact: false })).toBeVisible()
  // Debounce real: digitar vários caracteres não deve gerar uma consulta por tecla.
  await page.getByPlaceholder('Buscar nome ou código de barras...').pressSequentially('teclado', { delay: 25 })
  await expect.poll(() => catalogQueries.filter(url => new URL(url).searchParams.has('q')).length).toBe(1)
  const searches = catalogQueries.filter(url => new URL(url).searchParams.has('q'))
  expect(new URL(searches[0]).searchParams.get('q')).toBe('teclado')
})

test('a tela de login mantém formulário utilizável em 360px', async ({ page }) => {
  await page.route('**/php/valida_sessao.php', route => route.fulfill({ status: 401, json: { status: 'nok', data: [] } }))
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/login')
  await expect(page.getByLabel('E-mail corporativo')).toBeVisible()
  await expect(page.getByLabel('Senha', { exact: true })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  expect(overflow).toBe(false)
})


test('perfil leitor não recebe ações administrativas nem preços comerciais', async ({ page }) => {
  await page.route('**/php/valida_sessao.php', route => route.fulfill({
    json: { status: 'ok', data: { id: '2', nome: 'Pessoa Leitura',
      email_corporativo: 'leitor@example.test', perfil: 'leitor',
      capacidades: ['produtos.visualizar'] } },
  }))
  await page.route('**/php/produtos_paginados.php**', route => route.fulfill({
    json: { status: 'ok', data: {
      produtos: [{ id: '42', nome: 'Teclado', categoria: 'Periféricos',
        unidade: 'un', estoque: '10.000', codigo_barras: null }],
      paginacao: { pagina_atual: 1, por_pagina: 20, total: 1, ultima_pagina: 1 },
    } },
  }))

  await page.goto('/produtos')
  await expect(page.getByText('Teclado')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Preço' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Novo produto' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Equipe' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Arquivar Teclado' })).toHaveCount(0)

  await page.goto('/usuarios')
  await expect(page.getByText('Acesso restrito')).toBeVisible()
})
