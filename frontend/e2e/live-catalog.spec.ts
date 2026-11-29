import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Somente ambientes de homologação efêmeros: nunca executar contra produção.
// Este teste modifica o catálogo, e por isso exige uma flag explícita.
test('fluxo real de produto: criar, editar e arquivar via Laravel + MySQL', async ({ page }) => {
  const baseURL = process.env.GENNUS_E2E_BASE_URL
  const email = process.env.GENNUS_E2E_ADMIN_EMAIL
  const password = process.env.GENNUS_E2E_ADMIN_PASSWORD
  test.skip(!baseURL || !email || !password || process.env.GENNUS_E2E_ALLOW_WRITES !== 'true',
    'Teste de escrita exige ambiente isolado e GENNUS_E2E_ALLOW_WRITES=true.')

  const name = 'Produto E2E ' + randomUUID().slice(0, 8)
  await page.goto('/login')
  await page.getByLabel('E-mail corporativo').fill(email!)
  await page.getByLabel('Senha', { exact: true }).fill(password!)
  await page.getByRole('button', { name: /Entrar no Gennus/i }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  await page.goto('/produtos/novo')
  await page.getByLabel('Nome do produto').fill(name)
  await page.getByLabel('Categoria').fill('Homologação')
  await page.getByLabel('Custo (R$)').fill('10.50')
  await page.getByLabel('Preço de venda (R$)').fill('14.90')
  await page.getByLabel('Estoque inicial').fill('4.000')
  await page.getByRole('button', { name: 'Cadastrar produto' }).click()
  await expect(page).toHaveURL(/\/produtos$/)

  await page.getByPlaceholder('Buscar nome ou código de barras...').fill(name)
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Abrir ' + name }).click()
  await expect(page).toHaveURL(/\/produtos\/\d+$/)
  await page.getByLabel('Preço de venda (R$)').fill('15.90')
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page).toHaveURL(/\/produtos$/)

  await page.getByPlaceholder('Buscar nome ou código de barras...').fill(name)
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await expect(page.getByText(/15,90/)).toBeVisible()
  await page.getByRole('button', { name: 'Arquivar ' + name }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByText('Nenhum produto encontrado')).toBeVisible()
})
