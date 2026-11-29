import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test('gestor cadastra leitor e valida RBAC com Laravel + MySQL reais', async ({ page, browser }) => {
  const baseURL = process.env.GENNUS_E2E_BASE_URL
  const adminEmail = process.env.GENNUS_E2E_ADMIN_EMAIL
  const adminPassword = process.env.GENNUS_E2E_ADMIN_PASSWORD
  test.skip(!baseURL || !adminEmail || !adminPassword || process.env.GENNUS_E2E_ALLOW_WRITES !== 'true',
    'Teste de escrita exige base efêmera isolada e GENNUS_E2E_ALLOW_WRITES=true.')

  const readerEmail = 'e2e.' + randomUUID().slice(0, 8) + '@example.test'
  const readerPassword = 'SenhaE2E-' + randomUUID().replaceAll('-', '').slice(0, 16)

  await page.goto('/login')
  await page.getByLabel('E-mail corporativo').fill(adminEmail!)
  await page.getByLabel('Senha', { exact: true }).fill(adminPassword!)
  await page.getByRole('button', { name: /Entrar no Gennus/i }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  await page.goto('/usuarios/novo')
  await page.getByLabel('Nome', { exact: true }).fill('Leitor E2E')
  await page.getByLabel('Sobrenome').fill('Teste')
  await page.getByLabel('E-mail corporativo').fill(readerEmail)
  await page.getByLabel('Senha inicial').fill(readerPassword)
  await page.getByLabel('Confirmar senha').fill(readerPassword)
  await page.getByLabel('Perfil inicial').selectOption('leitor')
  await page.getByRole('button', { name: 'Criar funcionário' }).click()
  await expect(page).toHaveURL(/\/usuarios$/)
  await expect(page.getByText(readerEmail, { exact: true })).toBeVisible()

  const readerContext = await browser.newContext()
  try {
    const readerPage = await readerContext.newPage()
    await readerPage.goto('/login')
    await readerPage.getByLabel('E-mail corporativo').fill(readerEmail)
    await readerPage.getByLabel('Senha', { exact: true }).fill(readerPassword)
    await readerPage.getByRole('button', { name: /Entrar no Gennus/i }).click()
    await expect(readerPage).toHaveURL(/\/dashboard$/)

    await readerPage.goto('/produtos')
    await expect(readerPage.getByRole('link', { name: 'Novo produto' })).toHaveCount(0)
    await expect(readerPage.getByRole('link', { name: 'Equipe' })).toHaveCount(0)
    await readerPage.goto('/usuarios')
    await expect(readerPage.getByText('Acesso restrito')).toBeVisible()

    const result = await readerPage.request.get('/php/usuarios_get.php')
    expect(result.status()).toBe(403)
  } finally {
    await readerContext.close()
  }
})
