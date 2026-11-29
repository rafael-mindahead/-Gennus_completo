import type {
  Capability, DashboardData, Product, ProductFilters, ProductInput, ProductPage,
  Role, Session, Staff, StaffInput, StaffPage,
} from './types'

type Envelope<T> = { status: 'ok' | 'nok' | 'error'; mensagem?: string; message?: string; errors?: Record<string, string[]>; data: T }
export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
  }
}
let csrfToken: string | null = null

function safeId(value: unknown): string {
  if (typeof value === 'string' && /^[1-9]\d*$/.test(value)) return value
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value)
  throw new ApiError(0, 'O servidor retornou um identificador inválido ou sem precisão garantida.')
}
function product(item: Product): Product { return { ...item, id: safeId(item.id), estoque: String(item.estoque), custo: String(item.custo ?? ''), preco: String(item.preco ?? '') } }
function staff(item: Staff): Staff { return { ...item, id: safeId(item.id) } }
async function readCsrf(force = false): Promise<string> {
  if (csrfToken && !force) return csrfToken
  const result = await request<{ csrf_token: string }>('/php/csrf.php')
  if (!result?.csrf_token) throw new ApiError(0, 'Token CSRF não foi recebido.')
  csrfToken = result.csrf_token
  return csrfToken
}

export async function request<T>(path: string, options: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json'
    headers['X-CSRF-TOKEN'] = await readCsrf()
  }
  let response: Response
  try {
    response = await fetch(path, {
      method, headers, credentials: 'same-origin',
      cache: 'no-store', body: method === 'GET' ? undefined : JSON.stringify(options.body ?? {}),
    })
  } catch {
    throw new ApiError(0, 'Não foi possível confirmar a operação. Confira a conexão e consulte os dados antes de tentar novamente.')
  }
  let payload: Envelope<T> | null = null
  try { payload = await response.json() as Envelope<T> } catch { /* response may not be JSON */ }
  if (response.status === 419) {
    csrfToken = null
    try { await readCsrf(true) } catch { /* próxima ação poderá obter um novo token */ }
    throw new ApiError(419, 'Sessão de segurança expirada. A ação não foi confirmada; revise e envie novamente.')
  }
  if (response.status === 401) {
    // Uma sessão expirada não pode reutilizar o CSRF da sessão anterior no próximo login.
    csrfToken = null
    if (path !== '/php/usuario_login.php' && path !== '/php/valida_sessao.php') {
      window.dispatchEvent(new Event('gennus:unauthorized'))
    }
  }
  if (!response.ok || !payload || payload.status !== 'ok') {
    const generic = response.status === 401 ? 'Não autenticado ou sessão expirada.'
      : response.status === 403 ? 'Você não tem permissão para esta operação.'
      : response.status === 429 ? 'Limite de tentativas atingido. Aguarde antes de tentar novamente.'
      : response.status === 422 ? 'Confira os campos informados.'
      : response.status >= 500 ? 'Serviço indisponível. A ação pode não ter sido confirmada.'
      : 'Não foi possível concluir a solicitação.'
    const fields = payload?.errors
    const message = response.status === 401 ? generic : (payload?.mensagem || payload?.message || generic)
    throw new ApiError(response.status, message, fields)
  }
  return payload.data
}
export async function getSession(): Promise<Session> {
  const raw = await request<Session>('/php/valida_sessao.php')
  if (!raw || !Array.isArray(raw.capacidades) || !['leitor', 'operador', 'administrador'].includes(raw.perfil)) {
    throw new ApiError(503, 'A API de sessão ainda não fornece perfil e capacidades verificadas. O acesso foi bloqueado por segurança.')
  }
  return { ...raw, id: safeId(raw.id), capacidades: raw.capacidades.filter((cap): cap is Capability => typeof cap === 'string') }
}
export async function login(values: { email: string; senha: string }): Promise<void> {
  await readCsrf()
  await request('/php/usuario_login.php', { method: 'POST', body: values })
  // O Laravel regenera o token CSRF ao autenticar; não reutilizar o token anônimo.
  csrfToken = null
}
export async function logout(): Promise<void> {
  await request('/php/cliente_logoff.php', { method: 'POST' })
  csrfToken = null
}
export async function getDashboard(): Promise<DashboardData> {
  return request<DashboardData>('/php/dashboard_resumo.php')
}
export async function getProducts(filters: ProductFilters): Promise<ProductPage> {
  const params = new URLSearchParams({
    page: String(filters.page), per_page: String(filters.per_page), sort: filters.sort,
    order: filters.order,
  })
  if (filters.q.trim()) params.set('q', filters.q.trim())
  if (filters.unidade) params.set('unidade', filters.unidade)
  if (filters.categoria.trim()) params.set('categoria', filters.categoria.trim())
  const data = await request<ProductPage>('/php/produtos_paginados.php?' + params)
  if (!Array.isArray(data?.produtos) || !data.paginacao) throw new ApiError(0, 'Contrato de paginação inválido.')
  return { ...data, produtos: data.produtos.map(product) }
}
export async function getProduct(id: string): Promise<Product> {
  const data = await request<Product[]>('/php/produto_get.php?id=' + encodeURIComponent(id))
  if (!Array.isArray(data) || !data.length) throw new ApiError(404, 'Produto não encontrado.')
  return product(data[0])
}
export const createProduct = (data: ProductInput) =>
  request('/php/produto_novo.php', { method: 'POST', body: { ...data, categoria: data.categoria || null, codigo_barras: data.codigo_barras || null } })
export const updateProduct = (id: string, data: ProductInput) =>
  request('/php/produto_alterar.php?id=' + encodeURIComponent(id), { method: 'POST', body: { ...data, categoria: data.categoria || null, codigo_barras: data.codigo_barras || null } })
export const archiveProduct = (id: string) =>
  request('/php/produto_excluir.php?id=' + encodeURIComponent(id), { method: 'POST' })
export async function getStaff(page: number, perPage = 20): Promise<StaffPage> {
  const data = await request<StaffPage>('/php/usuarios_get.php?page=' + page + '&per_page=' + perPage)
  if (!Array.isArray(data?.usuarios) || !data.paginacao) throw new ApiError(0, 'Contrato de funcionários inválido.')
  return { ...data, usuarios: data.usuarios.map(staff) }
}
export const createStaff = (data: StaffInput) =>
  request('/php/usuario_novo.php', { method: 'POST', body: data })
export const setBlocked = (id: string, blocked: boolean) =>
  request('/php/' + (blocked ? 'usuario_bloquear.php' : 'usuario_desbloquear.php'), { method: 'POST', body: { usuario_id: id } })
export const setStaffRole = (id: string, perfil: Exclude<Role, 'administrador'>) =>
  request('/php/usuario_perfil.php', { method: 'POST', body: { usuario_id: id, perfil } })
export const setStaffStatus = (id: string, situacao_funcional: Staff['situacao_funcional']) =>
  request('/php/usuario_situacao.php', { method: 'POST', body: { usuario_id: id, situacao_funcional } })
