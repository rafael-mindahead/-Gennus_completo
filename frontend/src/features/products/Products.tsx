import { useEffect, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ArrowDownUp, ArrowRight, Package, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { ApiError, archiveProduct, getProducts } from '../../shared/api'
import { currency, decimal } from '../../shared/format'
import { Badge, ConfirmDialog, Notice, PageHeader, Pager, Panel, StateBlock } from '../../shared/ui'
import { useAuth } from '../auth/AuthContext'
import type { Product, ProductFilters } from '../../shared/types'

export default function Products() {
  const { has } = useAuth()
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [target, setTarget] = useState<Product | null>(null)
  const [notice, setNotice] = useState<{ message: string; variant: 'success' | 'error' } | null>(null)
  const rawPage = Number(params.get('page'))
  const page = Number.isSafeInteger(rawPage) && rawPage >= 1 ? rawPage : 1
  const queryFromUrl = params.get('q') || ''
  // O rascunho só é válido para a URL em que foi digitado (suporta voltar/avançar).
  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string } | null>(null)
  const searchInput = searchDraft?.base === queryFromUrl ? searchDraft.value : queryFromUrl
  const categoryFromUrl = params.get('categoria') ?? ''
  const [categoryDraft, setCategoryDraft] = useState<{ base: string; value: string } | null>(null)
  const categoryInput = categoryDraft?.base === categoryFromUrl ? categoryDraft.value : categoryFromUrl

  useEffect(() => {
    if (searchInput === queryFromUrl) return
    const timeout = window.setTimeout(() => {
      setParams(previous => {
        const next = new URLSearchParams(previous)
        if (searchInput.trim()) next.set('q', searchInput.trim())
        else next.delete('q')
        next.delete('page')
        return next
      }, { replace: true })
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [searchInput, queryFromUrl, setParams])
  useEffect(() => {
    if (categoryInput === categoryFromUrl) return
    const timeout = window.setTimeout(() => {
      setParams(previous => {
        const next = new URLSearchParams(previous)
        if (categoryInput.trim()) next.set('categoria', categoryInput.trim())
        else next.delete('categoria')
        next.delete('page')
        return next
      }, { replace: true })
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [categoryInput, categoryFromUrl, setParams])
  const filters: ProductFilters = {
    page, per_page: 20, q: queryFromUrl.slice(0, 120), unidade: ['un', 'kg', 'L'].includes(params.get('unidade') ?? '') ? (params.get('unidade') ?? '') : '',
    categoria: (params.get('categoria') ?? '').slice(0, 120),
    sort: ['id', 'nome', 'estoque'].includes(params.get('sort') ?? '') ? (params.get('sort') ?? 'id') : 'id',
    order: params.get('order') === 'asc' ? 'asc' : 'desc',
  }
  const query = useQuery({ queryKey: ['products', filters], queryFn: () => getProducts(filters), placeholderData: keepPreviousData })
  const mutation = useMutation({
    mutationFn: (id: string) => archiveProduct(id),
    onSuccess: async () => {
      setNotice({ message: 'Produto arquivado. O saldo e a regra de recuperação permanecem sob responsabilidade do Laravel.', variant: 'success' })
      setTarget(null)
      await client.invalidateQueries({ queryKey: ['products'] })
      await client.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error) => {
      setTarget(null)
      setNotice({ message: error instanceof ApiError ? 'Arquivamento não confirmado: ' + error.message : 'Não foi possível confirmar o arquivamento.', variant: 'error' })
    },
  })

  function setFilter(name: string, value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous)
      if (value) next.set(name, value)
      else next.delete(name)
      if (name !== 'page') next.delete('page')
      return next
    })
  }

  const showMoney = has('produtos.gravar')
  return <div className="page-fade">
    <PageHeader title="Produtos" description="Tudo o que compõe sua operação, organizado para encontrar e agir sem perder contexto." overline="CATÁLOGO / PRODUTOS" action={has('produtos.gravar') ? <Link className="btn btn-primary" to="/produtos/novo"><Plus size={17} /> Novo produto</Link> : undefined} />
    <Panel className="catalog-panel">
      <div className="catalog-toolbar">
        <div className="catalog-heading"><span className="catalog-heading-symbol"><Package size={20}/></span><div><h2>Catálogo ativo</h2><p>Busca e paginação realizadas no servidor</p></div></div>
        <span className="catalog-server-indicator"><span /> Dados do Laravel</span>
      </div>
      <div className="catalog-filters">
        <label className="search-control"><Search size={18} /><span className="sr-only">Buscar nome ou código de barras</span><input value={searchInput} onChange={e => setSearchDraft({ base: queryFromUrl, value: e.target.value })} placeholder="Buscar nome ou código de barras..." maxLength={120} type="search" /></label>
        <label className="category-control"><span className="sr-only">Filtrar por categoria</span><input type="search" placeholder="Categoria" maxLength={120} value={categoryInput} onChange={e => setCategoryDraft({ base: categoryFromUrl, value: e.target.value })} /></label>
        <label className="select-control"><SlidersHorizontal size={16}/><span className="sr-only">Filtrar por unidade</span><select aria-label="Filtrar por unidade" value={filters.unidade} onChange={e => setFilter('unidade', e.target.value)}><option value="">Todas unidades</option><option value="un">Unidades (un)</option><option value="kg">Quilogramas (kg)</option><option value="L">Litros (L)</option></select></label>
        <label className="select-control"><ArrowDownUp size={16}/><span className="sr-only">Ordenar produtos</span><select aria-label="Ordenar produtos" value={filters.sort + ':' + filters.order} onChange={e => { const [sort, order] = e.target.value.split(':'); setParams(previous => {const next = new URLSearchParams(previous); next.set('sort', sort); next.set('order', order); next.delete('page');return next}) }}><option value="id:desc">Mais recentes</option><option value="id:asc">Mais antigos</option><option value="nome:asc">Nome A–Z</option><option value="nome:desc">Nome Z–A</option><option value="estoque:asc">Menor estoque</option></select></label>
      </div>
      <Notice message={notice?.message} variant={notice?.variant} />
      {query.isPending ? <StateBlock kind="loading" title="Carregando catálogo" message="Consultando a página solicitada." /> :
        query.isError || !query.data ? <StateBlock kind="error" title="Não foi possível listar produtos" message={query.error instanceof Error ? query.error.message : 'A API não respondeu.'} onRetry={() => void query.refetch()} /> :
        query.data.produtos.length === 0 ? <StateBlock title="Nenhum produto encontrado" message="Altere os filtros ou cadastre um novo produto, se sua conta tiver autorização." /> :
        <>
          <div className="table-wrap">
            <table className="data-table"><thead><tr><th>Produto</th><th>Categoria</th><th>Unidade</th><th>Saldo oficial</th>{showMoney && <th>Preço</th>}<th>Situação</th><th><span className="sr-only">Ações</span></th></tr></thead><tbody>
              {query.data.produtos.map(item => <tr key={item.id}>
                <td><Link className="product-cell" to={'/produtos/' + item.id}><span className="product-monogram">{item.nome.trim().slice(0, 1).toUpperCase()}</span><span><strong>{item.nome}</strong><small>{item.codigo_barras ? 'EAN: ' + item.codigo_barras : 'ID: ' + item.id}</small></span></Link></td>
                <td className="table-muted">{item.categoria || 'Sem categoria'}</td>
                <td><span className="unit-pill">{item.unidade}</span></td>
                <td className="numeric-cell">{decimal(item.estoque, 3)} <small>{item.unidade}</small></td>
                {showMoney && <td className="numeric-cell">{currency(item.preco)}</td>}
                <td><Badge variant={Number(item.estoque) === 0 ? 'warning' : 'success'}>{Number(item.estoque) === 0 ? 'Zerado' : 'Disponível'}</Badge></td>
                <td><div className="row-actions"><Link to={'/produtos/' + item.id} className="icon-action" title="Detalhes" aria-label={'Abrir ' + item.nome}><ArrowRight size={17} /></Link>{has('produtos.excluir') && <button className="icon-action destructive" aria-label={'Arquivar ' + item.nome} title="Arquivar produto" onClick={() => {setNotice(null);setTarget(item)}}><Trash2 size={17} /></button>}</div></td>
              </tr>)}
            </tbody></table>
          </div>
          <Pager pagination={query.data.paginacao} onPage={value => setFilter('page', String(value))} />
        </>
      }
      {query.isFetching && query.data && <p className="table-refreshing" role="status">Atualizando resultados…</p>}
    </Panel>
    <div className="catalog-footnote"><span className="footnote-symbol">i</span> Valores de estoque exibidos como referência oficial. Esta tela não permite movimentar saldo; alterações são transacionadas no Laravel.</div>
    <ConfirmDialog open={!!target} title="Arquivar este produto?" message={'O produto “' + (target?.nome ?? '') + '” sairá do catálogo ativo. A restauração depende das regras e permissões do servidor.'} onCancel={() => setTarget(null)} onConfirm={() => target && mutation.mutate(target.id)} busy={mutation.isPending} destructive />
  </div>
}
