import { lazy, Suspense, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router'
import { ArrowRight, Boxes, ChevronDown, CircleHelp, Gauge, LayoutGrid, LogOut, Menu, Package, Shield, Users, X } from 'lucide-react'
import { AuthProvider, useAuth } from '../features/auth/AuthContext'
import { LoginPage } from '../features/auth/Login'
import { Button, StateBlock } from '../shared/ui'
import type { Capability } from '../shared/types'
import { initials } from '../shared/format'

const Dashboard = lazy(() => import('../features/dashboard/Dashboard'))
const Products = lazy(() => import('../features/products/Products'))
const ProductForm = lazy(() => import('../features/products/ProductForm'))
const UsersPage = lazy(() => import('../features/users/Users'))
const StaffForm = lazy(() => import('../features/users/StaffForm'))
const Account = lazy(() => import('../features/account/Account'))

const titles: Record<string, string> = {
  '/dashboard': 'Visão geral', '/produtos': 'Produtos', '/produtos/novo': 'Novo produto',
  '/usuarios': 'Equipe', '/usuarios/novo': 'Novo funcionário', '/conta': 'Minha conta',
}
function Brand({ compact = false }: { compact?: boolean }) {
  return <Link to="/dashboard" className={'brand ' + (compact ? 'brand-compact' : '')} aria-label="Gennus, início">
    <span className="brand-emblem" aria-hidden="true"><i /><i /><i /><i /></span>
    <span className="brand-label"><strong>gennus<span>.</span></strong><small>WORKSPACE</small></span>
  </Link>
}
function RequireSession() {
  const { session, error, loading, retry } = useAuth()
  if (loading) return <div className="fullscreen-state"><StateBlock kind="loading" title="Validando sessão" message="Verificando sua identidade e permissões no servidor." /></div>
  if (error?.status === 401) return <Navigate to="/login" replace />
  if (error) return <div className="fullscreen-state"><StateBlock kind="error" title="Sessão não disponível" message={error.message} onRetry={retry} /></div>
  if (!session) return <Navigate to="/login" replace />
  return <Outlet />
}
function RequireCapability({ ability }: { ability: Capability }) {
  const { has } = useAuth()
  return has(ability) ? <Outlet /> : <StateBlock kind="denied" title="Acesso restrito" message="Seu perfil não tem autorização do Laravel para consultar este módulo." />
}
function Shell() {
  const { session, has, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const segment = location.pathname.startsWith('/produtos/') && location.pathname !== '/produtos/novo' ? 'Detalhe do produto' : titles[location.pathname] ?? 'Gennus'
  const closeMobile = () => setMobileOpen(false)

  async function handleLogout() {
    setLogoutError('')
    try { await signOut() } catch { setLogoutError('Não foi possível confirmar o logout. Tente novamente.'); }
  }
  const nav = (to: string, label: string, icon: typeof Gauge, end = false) => {
    const Icon = icon
    return <NavLink to={to} end={end} onClick={closeMobile} className={({ isActive }) => 'nav-link ' + (isActive ? 'active' : '')}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></NavLink>
  }
  return <div className="app-shell">
    {mobileOpen && <button className="sidebar-scrim" aria-label="Fechar menu" onClick={closeMobile} />}
    <aside className={'sidebar ' + (mobileOpen ? 'is-open' : '')}>
      <div className="sidebar-top"><Brand /><button className="mobile-close" aria-label="Fechar menu" onClick={closeMobile}><X size={20} /></button></div>
      <div className="sidebar-workspace"><span className="workspace-icon"><LayoutGrid size={17} /></span><span><strong>Gennus 2.0</strong><small>ERP operacional</small></span><ChevronDown size={14} /></div>
      <nav className="sidebar-nav" aria-label="Menu principal">
        <p className="nav-section-label">WORKSPACE</p>
        {nav('/dashboard', 'Visão geral', Gauge, true)}
        {has('produtos.visualizar') && nav('/produtos', 'Produtos', Package)}
        {has('usuarios.gerenciar') && nav('/usuarios', 'Equipe', Users)}
        <p className="nav-section-label nav-secondary-label">FUTURO</p>
        <div className="nav-disabled" title="Aguardando contratos do backend"><Boxes size={18} /><span>Vendas & finanças</span><span className="soon">P2</span></div>
        <div className="nav-disabled" title="Aguardando API homologada"><Shield size={18} /><span>Auditoria</span><span className="soon">P1</span></div>
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-help"><CircleHelp size={17} /><span>Operação conectada ao Laravel</span></div>
        <Link to="/conta" className="profile-card" onClick={closeMobile}>
          <span className="avatar">{initials(session?.nome ?? 'U')}</span>
          <span className="profile-info"><strong>{session?.nome}</strong><small>{session?.perfil}</small></span><ArrowRight size={16} />
        </Link>
      </div>
    </aside>
    <div className="main-area">
      <header className="topbar">
        <div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Abrir menu"><Menu size={21} /></button><span className="breadcrumb-root">Workspace</span><span className="breadcrumb-slash">/</span><strong>{segment}</strong></div>
        <div className="topbar-right"><span className="environment-status">Portal Gennus 2.0</span><button className="topbar-signout" type="button" onClick={() => void handleLogout()} aria-label="Encerrar sessão" title="Encerrar sessão"><LogOut size={17} /></button><Link className="topbar-avatar" to="/conta" aria-label="Minha conta">{initials(session?.nome ?? 'U')}</Link></div>
      </header>
      {logoutError && <div className="topbar-alert" role="alert">{logoutError} <Button variant="quiet" onClick={() => navigate('/conta')}>Abrir conta</Button></div>}
      <main id="main" className="main-content"><Suspense fallback={<StateBlock kind="loading" title="Carregando módulo" message="Preparando a interface…" />}><Outlet /></Suspense></main>
    </div>
  </div>
}
function NotFound() { return <div className="fullscreen-state"><StateBlock kind="empty" title="Página não encontrada" message="O endereço solicitado não existe no workspace Gennus." /><Link to="/dashboard" className="under-state-link">Voltar à visão geral</Link></div> }

export function App() {
  return <AuthProvider>
    <a className="skip-link" href="#main">Pular para o conteúdo</a>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireSession />}>
        <Route element={<Shell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/conta" element={<Account />} />
          <Route element={<RequireCapability ability="produtos.visualizar" />}>
            <Route path="/produtos" element={<Products />} />
            <Route path="/produtos/:id" element={<ProductForm />} />
          </Route>
          <Route element={<RequireCapability ability="produtos.gravar" />}>
            <Route path="/produtos/novo" element={<ProductForm />} />
          </Route>
          <Route element={<RequireCapability ability="usuarios.gerenciar" />}>
            <Route path="/usuarios" element={<UsersPage />} />
          </Route>
          <Route element={<RequireCapability ability="usuarios.criar" />}>
            <Route path="/usuarios/novo" element={<StaffForm />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  </AuthProvider>
}
