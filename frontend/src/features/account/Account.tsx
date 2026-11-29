import { useState } from 'react'
import { LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { Badge, Button, InlineError, PageHeader, Panel } from '../../shared/ui'

export default function Account() {
  const { session, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function handleLogout() {
    setBusy(true); setError('')
    try { await signOut() } catch { setError('Não foi possível confirmar a saída. Recarregue a página e tente novamente.') }
    finally { setBusy(false) }
  }
  return <div className="page-fade">
    <PageHeader overline="WORKSPACE / IDENTIDADE" title="Minha conta" description="Identidade e permissões conforme a sessão autorizada pelo Laravel." />
    <div className="account-layout">
      <Panel title="Informações da conta" description="Dados obtidos da sessão ativa."><div className="account-fields">
        <div><span><UserRound size={17}/> Nome</span><strong>{session?.nome || 'Não informado'}</strong></div>
        <div><span><Mail size={17}/> E-mail corporativo</span><strong>{session?.email_corporativo || 'Não informado'}</strong></div>
        <div><span><ShieldCheck size={17}/> Perfil</span><Badge variant="purple">{session?.perfil || 'Indisponível'}</Badge></div>
      </div></Panel>
      <Panel title="Permissões efetivas" description="Capacidades retornadas pelos Gates do servidor.">
        {session?.capacidades.length ? <div className="capabilities">{session.capacidades.map(value => <Badge key={value} variant="neutral">{value}</Badge>)}</div> : <p className="muted">Nenhuma capacidade encontrada.</p>}
      </Panel>
    </div>
    <div className="logout-panel"><div><h2>Encerrar sessão</h2><p>Saia com segurança deste dispositivo. O backend invalida a sessão.</p></div><Button variant="secondary" busy={busy} onClick={() => void handleLogout()}><LogOut size={17}/> Sair da conta</Button></div>
    <InlineError message={error} />
  </div>
}
