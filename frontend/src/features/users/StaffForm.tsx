import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, KeyRound, Save, ShieldCheck, UserPlus } from 'lucide-react'
import { ApiError, createStaff } from '../../shared/api'
import { Button, ConfirmDialog, Field, InlineError, PageHeader, Panel } from '../../shared/ui'
import { useUnsavedNavigation } from '../../shared/useUnsavedNavigation'

const schema = z.object({
  nome: z.string().trim().min(1, 'Nome obrigatório.').max(120),
  sobrenome: z.string().trim().min(1, 'Sobrenome obrigatório.').max(120),
  email_corporativo: z.email('Informe um e-mail válido.').max(255),
  senha: z.string().min(8, 'Mínimo de 8 caracteres.').max(120),
  confirmar_senha: z.string(),
  perfil: z.enum(['operador', 'leitor']),
}).refine(data => data.senha === data.confirmar_senha, { path: ['confirmar_senha'], message: 'As senhas não coincidem.' })
type Values = z.infer<typeof schema>

export default function StaffForm() {
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const client = useQueryClient()
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { nome: '', sobrenome: '', email_corporativo: '', senha: '', confirmar_senha: '', perfil: 'leitor' },
  })
  const mutation = useMutation({
    mutationFn: (values: Values) => createStaff({ nome: values.nome, sobrenome: values.sobrenome, email_corporativo: values.email_corporativo, senha: values.senha, perfil: values.perfil }),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['staff'] }); navigate('/usuarios', { replace: true }) },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : 'Cadastro não confirmado; verifique a lista antes de repetir.'),
  })
  const navigation = useUnsavedNavigation(isDirty && !mutation.isPending && !mutation.isSuccess)
  useEffect(() => {
    function confirmLeave(event: BeforeUnloadEvent) {
      if (!isDirty || mutation.isPending) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', confirmLeave)
    return () => window.removeEventListener('beforeunload', confirmLeave)
  }, [isDirty, mutation.isPending])

  function leaveForm() {
    navigate('/usuarios')
  }

  return <div className="page-fade">
    <Link to="/usuarios" className="back-link"><ArrowLeft size={17}/> Voltar à equipe</Link>
    <PageHeader overline="ADMINISTRAÇÃO / CONVITE INTERNO" title="Novo funcionário" description="Crie uma conta corporativa com as permissões adequadas." />
    <div className="form-layout">
      <Panel className="form-panel">
        <div className="form-section-head"><span className="form-icon"><UserPlus size={21}/></span><div><h2>Dados de acesso</h2><p>Esta é uma ação administrativa. Não existe cadastro público.</p></div></div>
        <form noValidate onSubmit={handleSubmit(values => { setError(''); mutation.mutate(values) })}>
          <div className="form-field-grid">
            <Field label="Nome" id="nome" placeholder="Primeiro nome" maxLength={120} {...register('nome')} error={errors.nome?.message} />
            <Field label="Sobrenome" id="sobrenome" placeholder="Sobrenome" maxLength={120} {...register('sobrenome')} error={errors.sobrenome?.message} />
            <Field label="E-mail corporativo" type="email" autoComplete="off" id="email_corporativo" placeholder="nome@empresa.com" {...register('email_corporativo')} error={errors.email_corporativo?.message} />
            <div className="field"><label htmlFor="perfil">Perfil inicial</label><select id="perfil" {...register('perfil')}><option value="leitor">Leitor — consulta</option><option value="operador">Operador — produtos</option></select>{errors.perfil && <span role="alert" className="field-error">{errors.perfil.message}</span>}</div>
            <Field label="Senha inicial" id="senha" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" {...register('senha')} error={errors.senha?.message} />
            <Field label="Confirmar senha" id="confirmar_senha" type="password" autoComplete="new-password" placeholder="Repita a senha" {...register('confirmar_senha')} error={errors.confirmar_senha?.message} />
          </div>
          <InlineError message={error} />
          <div className="form-actions"><Button type="button" variant="secondary" onClick={leaveForm}>Cancelar</Button><Button type="submit" busy={mutation.isPending}><Save size={17}/> Criar funcionário</Button></div>
        </form>
      </Panel>
      <aside className="form-sidebar">
        <div className="form-side-card"><span className="aside-symbol"><KeyRound size={21}/></span><h3>Princípio do menor privilégio</h3><p>Novas contas podem ser criadas apenas como leitor ou operador. O primeiro administrador é provisionado internamente.</p></div>
        <div className="security-note"><ShieldCheck size={18}/><p>A senha não será salva no navegador nem exibida em listagens. O servidor aplica as regras finais de autenticação e controle de acesso.</p></div>
      </aside>
    </div>
    <ConfirmDialog open={navigation.blocked} title="Descartar alterações não salvas?" message="Os dados digitados serão perdidos se você sair desta página." onCancel={navigation.cancel} onConfirm={navigation.proceed} destructive />
  </div>
}
