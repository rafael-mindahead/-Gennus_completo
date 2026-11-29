import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, getProducts, getSession, request } from './api'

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
})
