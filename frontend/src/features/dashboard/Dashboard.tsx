import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, Boxes, CalendarDays, CircleAlert, Layers3, PackageCheck, RefreshCw, ScanLine } from 'lucide-react'
import { getDashboard } from '../../shared/api'
import { count, dateTime } from '../../shared/format'
import { Badge, Button, PageHeader, Panel, StateBlock } from '../../shared/ui'
import { useAuth } from '../auth/AuthContext'

export default function Dashboard() {
  const { session } = useAuth()
  const query = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard, refetchInterval: 30_000 })
  const data = query.data
  const units = data?.por_unidade ?? []
  const categories = (data?.por_categoria ?? []).slice().sort((a, b) => b.total - a.total).slice(0, 8)
  const maxCategory = Math.max(1, ...categories.map(item => item.total))
  const firstName = session?.nome.split(' ')[0] || 'Equipe'

  return <div className="page-fade">
    <PageHeader overline="WORKSPACE / VISÃO GERAL" title={'Olá, ' + firstName + '.'} description="O que importa na sua operação, com dados oficiais do Gennus." action={<span className="header-date"><CalendarDays size={15} />{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(new Date())}</span>} />
    <section className="dashboard-hero">
      <div className="hero-content"><span className="hero-label"><span className="hero-label-dot" /> CENTRAL OPERACIONAL</span><h2>Uma operação<br/><em>mais inteligente.</em></h2><p>Do cadastro ao saldo, suas decisões começam com informações confiáveis.</p><Link to="/produtos" className="hero-link">Explorar catálogo <ArrowRight size={17} /></Link></div>
      <div className="hero-visual" aria-hidden="true"><div className="hero-orbit hero-orbit-one" /><div className="hero-orbit hero-orbit-two" /><div className="hero-core"><span/><span/><span/><span/></div><span className="hero-star hero-star-a">✦</span><span className="hero-star hero-star-b">✦</span></div>
    </section>
    {query.isPending ? <StateBlock kind="loading" title="Consultando indicadores" message="Aguardando os agregados oficiais do Laravel." /> :
      query.isError || !data ? <StateBlock kind="error" title="Indicadores indisponíveis" message={query.error instanceof Error ? query.error.message : 'Falha ao carregar o dashboard.'} onRetry={() => void query.refetch()} /> :
      <>
        <div className="section-heading-row"><div><h2>Panorama do catálogo</h2><p>Contagem de produtos, não de unidades de estoque.</p></div><div className="source-meta"><span className="source-dot" /> {data.resumo.fonte} <span className="separator">·</span> {dateTime(data.resumo.atualizado_em)}</div></div>
        <div className="kpi-grid">
          <article className="kpi-card"><div className="kpi-top"><span>Produtos ativos</span><span className="kpi-symbol purple"><Boxes size={21} /></span></div><strong>{count(data.resumo.produtos_ativos)}</strong><p>Registros no catálogo operacional</p><span className="kpi-bottom">Fonte: MySQL / produtos</span></article>
          <article className="kpi-card"><div className="kpi-top"><span>Produtos sem saldo</span><span className="kpi-symbol coral"><CircleAlert size={21} /></span></div><strong>{count(data.resumo.produtos_zerados)}</strong><p>Produtos com estoque igual a zero</p><span className="kpi-bottom">Critério: estoque = 0</span></article>
          <article className="kpi-card"><div className="kpi-top"><span>Unidades cadastradas</span><span className="kpi-symbol blue"><Layers3 size={21} /></span></div><strong>{count(units.length)}</strong><p>Tipos de unidade com produtos ativos</p><span className="kpi-bottom">un · kg · L, sem somar saldos</span></article>
        </div>
        <div className="insight-grid">
          <Panel title="Distribuição por categoria" description="Contagem de produtos ativos, separada por unidade" action={<Badge variant="purple">Base oficial</Badge>} className="insight-main">
            {categories.length ? <div className="bar-list">{categories.map((item, index) => <div className="bar-item" key={item.categoria + '/' + item.unidade}><div className="bar-label"><span><span className="bar-rank">{String(index + 1).padStart(2, '0')}</span>{item.categoria}<small>{item.unidade}</small></span><strong>{count(item.total)}</strong></div><div className="bar-track" role="meter" aria-label={item.categoria + ', ' + item.unidade} aria-valuenow={item.total} aria-valuemin={0} aria-valuemax={maxCategory}><div className="bar-fill" style={{ width: (item.total / maxCategory * 100) + '%' }} /></div></div>)}</div> :
              <StateBlock title="Nenhuma categoria ainda" message="Cadastre produtos para começar a acompanhar a distribuição real." />}
            <div className="panel-footnote">Cada barra representa quantidade de produtos, não valor monetário nem quantidade em estoque.</div>
          </Panel>
          <Panel title="Estoque por unidade" description="Produtos cadastrados e sem saldo" className="insight-side">
            <div className="unit-list">{units.length ? units.map(unit => <div className="unit-card" key={unit.unidade}><div className="unit-card-top"><span className="unit-icon"><ScanLine size={18} /></span><div><strong>{unit.unidade === 'un' ? 'Unidades' : unit.unidade === 'kg' ? 'Quilogramas' : 'Litros'}</strong><small>{unit.unidade}</small></div></div><div className="unit-numbers"><span><strong>{count(unit.total)}</strong> produtos</span><Badge variant={unit.zerados > 0 ? 'warning' : 'success'}>{unit.zerados} zerados</Badge></div></div>) : <p className="muted">Não há produtos ativos para agrupar.</p>}</div>
            <div className="insight-callout"><PackageCheck size={19} /><p>O saldo de cada produto é oficial e consultado individualmente no catálogo. Ajustes manuais não estão disponíveis nesta versão.</p></div>
          </Panel>
        </div>
      </>
    }
    <div className="bottom-prompt"><div><h2>Continue de onde sua operação precisa.</h2><p>Consulte produtos e faça alterações apenas com as capacidades autorizadas na sua sessão.</p></div><Link to="/produtos" className="bottom-link">Abrir produtos <ArrowRight size={18} /></Link></div>
    {query.data && <Button variant="quiet" onClick={() => void query.refetch()} disabled={query.isFetching} className="refresh-control"><RefreshCw size={15} className={query.isFetching ? 'spin' : ''} /> Atualizar indicadores</Button>}
  </div>
}
