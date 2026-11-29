import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createProduct, getProducts, getSession, login, logout, request } from './api'

const ok = (data: unknown, status = 200) => new Response(JSON.stringify({ status: 'ok', data }), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('contratos HTTP', () => {
  it('usa sessão para resolver capacidades do Laravel', async () => {
    const fake = vi.fn().mockResolvedValue(ok({ id: '9007199254740993', nome: 'Lia', email_corporativo: 'lia@example.test', perfil: 'leitor', capacidades: ['produtos.visualizar'] }))
    vi.stubGlobal('fetch', fake)
    const result = await getSession()
    expect(result.id).toBe('9007199254740993')
    expect(result.capacidades).toEqual(['produtos.visualizar'])
  })
  it('nega sessão sem capacidades em vez de inferir perfil', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ id: 1, nome: 'Lia', perfil: 'leitor' })))
    await expect(getSession()).rejects.toMatchObject({ status: 503 })
  })
  it('preserva EAN textual na lista e envia paginação ao servidor', async () => {
    const spy = vi.fn().mockResolvedValue(ok({
      produtos: [{ id: '9007199254740993', nome: 'A', categoria: null, unidade: 'un', custo: '1.50', preco: '2.50', estoque: '3.000', codigo_barras: '0001234567890' }],
      paginacao: { pagina_atual: 1, por_pagina: 20, ultima_pagina: 1, total: 1 },
    }))
    vi.stubGlobal('fetch', spy)
    const data = await getProducts({ page: 1, per_page: 20, q: '0001234567890', unidade: '', categoria: '', sort: 'id', order: 'desc' })
    expect(data.produtos[0].codigo_barras).toBe('0001234567890')
    expect(data.produtos[0].id).toBe('9007199254740993')
    expect(spy.mock.calls[0][0]).toContain('q=0001234567890')
  })
  it('mantém erros 403 e 429 distintos', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'nok', mensagem: 'Sem acesso', data: [] }), { status: 403 })))
    await expect(request('/php/produto_get.php')).rejects.toMatchObject({ status: 403 })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'nok', mensagem: 'Limite', data: [] }), { status: 429 })))
    await expect(request('/php/produto_get.php')).rejects.toMatchObject({ status: 429 })
  })
  it('não considera erro de rede como confirmação', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    try { await request('/php/produto_get.php') } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect((error as ApiError).message).toMatch(/Não foi possível confirmar/)
    }
  })

  it('renova CSRF após login e usa o novo token para escrita e logout', async () => {
    const tokens: string[] = []
    const requests: string[] = []
    let issued = 0
    vi.stubGlobal('fetch', vi.fn(async (path: string, options?: RequestInit) => {
      requests.push(path)
      if (path === '/php/csrf.php') return ok({ csrf_token: 'token-' + (++issued) })
      const token = new Headers(options?.headers).get('X-CSRF-TOKEN')
      tokens.push(token ?? '')
      if (path === '/php/usuario_login.php') {
        if (token !== 'token-1') return new Response(null, { status: 419 })
        return ok({ id: '1' })
      }
      if (path === '/php/produto_novo.php' || path === '/php/cliente_logoff.php') {
        if (token !== 'token-2') return new Response(null, { status: 419 })
        return ok({})
      }
      throw new Error('Rota inesperada: ' + path)
    }))

    await login({ email: 'gestor@gennus.test', senha: 'senha-de-teste' })
    await createProduct({
      nome: 'Produto de teste', categoria: '', unidade: 'un',
      custo: '10.00', preco: '12.00', estoque: '1.000', codigo_barras: '',
    })
    await logout()

    expect(issued).toBe(2)
    expect(tokens).toEqual(['token-1', 'token-2', 'token-2'])
    expect(requests).toEqual([
      '/php/csrf.php', '/php/usuario_login.php',
      '/php/csrf.php', '/php/produto_novo.php', '/php/cliente_logoff.php',
    ])
  })

  it('descarta CSRF de sessão expirada antes do novo login', async () => {
    let issued = 0
    const loginTokens: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (path: string, options?: RequestInit) => {
      if (path === '/php/csrf.php') return ok({ csrf_token: 'token-' + (++issued) })
      if (path === '/php/usuario_login.php') {
        loginTokens.push(new Headers(options?.headers).get('X-CSRF-TOKEN') ?? '')
        return ok({ id: '1' })
      }
      if (path === '/php/produto_novo.php') return ok({})
      if (path === '/php/produto_get.php') {
        return new Response(JSON.stringify({ status: 'nok', data: [] }), { status: 401 })
      }
      throw new Error('Rota inesperada: ' + path)
    }))
    await login({ email: 'admin@example.test', senha: 'senha-de-teste' })
    await createProduct({
      nome: 'Produto', categoria: '', unidade: 'un',
      custo: '1.00', preco: '2.00', estoque: '0.000', codigo_barras: '',
    })
    await expect(request('/php/produto_get.php')).rejects.toMatchObject({ status: 401 })
    await login({ email: 'admin@example.test', senha: 'senha-de-teste' })
    expect(issued).toBe(3)
    expect(loginTokens).toEqual(['token-1', 'token-3'])
  })

})
