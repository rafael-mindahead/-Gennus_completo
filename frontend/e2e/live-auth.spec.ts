import { test, expect } from '@playwright/test'

test('login e logout reais preservam sessão e renovam CSRF no Laravel', async ({ page }) => {
  const baseURL = process.env.GENNUS_E2E_BASE_URL
  const email = process.env.GENNUS_E2E_ADMIN_EMAIL
  const password = process.env.GENNUS_E2E_ADMIN_PASSWORD
  test.skip(!baseURL || !email || !password, 'Integração real é opt-in e precisa de URL e credenciais de teste.')

  await page.goto('/login')
  await page.getByLabel('E-mail corporativo').fill(email!)
  await page.getByLabel('Senha', { exact: true }).fill(password!)
  await page.getByRole('button', { name: /Entrar no Gennus/i }).click()

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 })
  const sessionResponse = await page.request.get('/php/valida_sessao.php')
  expect(sessionResponse.status()).toBe(200)
  const session = await sessionResponse.json()
  expect(session.data.perfil).toBe('administrador')
  expect(session.data.capacidades).toContain('usuarios.gerenciar')

  // Logout é a primeira mutação após login: detecta CSRF desatualizado (HTTP 419).
  await page.getByRole('button', { name: 'Encerrar sessão' }).click()
  await expect(page).toHaveURL(/\/login$/)
  const afterLogout = await page.request.get('/php/valida_sessao.php')
  expect(afterLogout.status()).toBe(401)
})
