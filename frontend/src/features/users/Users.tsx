import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, LockKeyhole, Plus, ShieldCheck, UnlockKeyhole, UsersRound } from 'lucide-react'
import { ApiError, getStaff, setBlocked, setStaffRole, setStaffStatus } from '../../shared/api'
import { Badge, Button, ConfirmDialog, Notice, PageHeader, Pager, Panel, StateBlock } from '../../shared/ui'
import { useAuth } from '../auth/AuthContext'
import type { Staff } from '../../shared/types'

type PendingAction = { user: Staff; label: string; message: string; execute: () => Promise<unknown> }
export default function UsersPage() {
  const { session } = useAuth()
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [notice, setNotice] = useState<{ message: string; variant: 'success' | 'error' } | null>(null)
  const query = useQuery({ queryKey: ['staff', page], queryFn: () => getStaff(page), staleTime: 10_000 })
  const mutation = useMutation({
    mutationFn: (action: PendingAction) => action.execute(),
    onSuccess: async () => { setPending(null); setNotice({ message: 'Ação confirmada pelo servidor.', variant: 'success' }); await client.invalidateQueries({ queryKey: ['staff'] }); await client.invalidateQueries({ queryKey: ['session'] }); },
    onError: (error) => { setPending(null); setNotice({ message: error instanceof ApiError ? 'Operação não confirmada: ' + error.message : 'Falha de conexão. Consulte novamente antes de repetir.', variant: 'error' }); },
  })
  function choose(user: Staff, label: string, message: string, execute: () => Promise<unknown>) {
    setNotice(null)
    setPending({ user, label, message, execute })
  }
  const currentUserId = session?.id
  return <div className="page-fade">
    <PageHeader title="Equipe" description="Pessoas, acessos e responsabilidades em um só lugar." overline="ADMINISTRAÇÃO / EQUIPE" action={<Link to="/usuarios/novo" className="btn btn-primary"><Plus size={17} /> Novo funcionário</Link>} />
    <div className="team-intro"><div className="team-intro-icon"><ShieldCheck size={25}/></div><div><h2>Gestão de acessos</h2><p>Ações administrativas passam pelas permissões do Laravel e são confirmadas antes do envio. Contas administradoras são protegidas.</p></div></div>
    <Panel className="catalog-panel">
      <div className="catalog-toolbar"><div className="catalog-heading"><span className="catalog-heading-symbol"><UsersRound size={20}/></span><div><h2>Funcionários</h2><p>Listagem paginada · campos pessoais mínimos</p></div></div><Badge variant="purple">Admin</Badge></div>
      <Notice message={notice?.message} variant={notice?.variant} />
      {query.isPending ? <StateBlock kind="loading" title="Carregando equipe" message="Consultando a lista autorizada." /> :
        query.isError || !query.data ? <StateBlock kind="error" title="Não foi possível consultar" message={query.error instanceof Error ? query.error.message : 'A API de usuários está indisponível.'} onRetry={() => void query.refetch()} /> :
        query.data.usuarios.length === 0 ? <StateBlock title="Nenhum usuário nesta página" message="Não há registros disponíveis para o intervalo solicitado." /> :
        <><div className="table-wrap"><table className="data-table"><thead><tr><th>Colaborador</th><th>Perfil</th><th>Situação</th><th>Acesso</th><th><span className="sr-only">Ações</span></th></tr></thead><tbody>
          {query.data.usuarios.map(user => {
            const protectedUser = user.perfil === 'administrador' || user.id === currentUserId
            return <tr key={user.id}>
              <td><div className="product-cell"><span className="staff-avatar">{user.nome.slice(0, 1).toUpperCase()}</span><span><strong>{user.nome} {user.sobrenome ?? ''}</strong><small>{user.email_corporativo}</small></span></div></td>
              <td><Badge variant={user.perfil === 'administrador' ? 'purple' : 'neutral'}>{user.perfil}</Badge></td>
              <td><Badge variant={user.situacao_funcional === 'ativo' ? 'success' : user.situacao_funcional === 'inativo' ? 'warning' : 'danger'}>{user.situacao_funcional}</Badge></td>
              <td><Badge variant={user.bloqueado ? 'danger' : 'success'}>{user.bloqueado ? 'Bloqueado' : 'Liberado'}</Badge></td>
              <td>{protectedUser ? <span className="protected-label"><LockKeyhole size={14}/> Protegida</span> : <div className="staff-actions">
                <button title={user.bloqueado ? 'Desbloquear' : 'Bloquear'} aria-label={(user.bloqueado ? 'Desbloquear ' : 'Bloquear ') + user.nome} className="icon-action" onClick={() => choose(user, user.bloqueado ? 'Desbloquear conta' : 'Bloquear conta', 'Confirma alterar a condição de acesso de ' + user.nome + '?', () => setBlocked(user.id, !user.bloqueado))}>{user.bloqueado ? <UnlockKeyhole size={17}/> : <LockKeyhole size={17}/>}</button>
                <select aria-label={'Alterar perfil de ' + user.nome} value={user.perfil} onChange={e => { const role = e.target.value as 'leitor' | 'operador'; choose(user, 'Alterar perfil', 'Alterar o perfil de ' + user.nome + ' para ' + role + '?', () => setStaffRole(user.id, role)) }}><option value="leitor">Leitor</option><option value="operador">Operador</option></select>
                <select aria-label={'Alterar situação de ' + user.nome} value={user.situacao_funcional} onChange={e => { const situation = e.target.value as Staff['situacao_funcional']; choose(user, 'Alterar situação', 'Alterar situação funcional de ' + user.nome + ' para ' + situation + '?', () => setStaffStatus(user.id, situation)) }}><option value="ativo">Ativo</option><option value="inativo">Inativo</option><option value="desligado">Desligado</option></select>
              </div>}</td>
            </tr>
          })}
        </tbody></table></div><Pager pagination={query.data.paginacao} onPage={setPage}/></>}
    </Panel>
    <div className="bottom-prompt team-bottom"><div><h2>Uma equipe organizada começa pelo acesso correto.</h2><p>Cadastre operadores e leitores com permissões específicas para o trabalho.</p></div><Link to="/usuarios/novo" className="bottom-link">Adicionar pessoa <ArrowRight size={17}/></Link></div>
    <ConfirmDialog open={!!pending} title={pending?.label ?? 'Confirmar operação'} message={pending?.message ?? ''} busy={mutation.isPending} onCancel={() => setPending(null)} onConfirm={() => pending && mutation.mutate(pending)} destructive={pending?.label === 'Bloquear conta'} />
  </div>
}
