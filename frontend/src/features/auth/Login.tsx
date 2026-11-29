import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, Layers3, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Navigate } from 'react-router'
import { useAuth } from './AuthContext'
import { ApiError } from '../../shared/api'
import { Button, InlineError } from '../../shared/ui'

export function LoginPage() {
  const { session, signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (session) return <Navigate to="/dashboard" replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try { await signIn(email.trim(), password) }
    catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'E-mail ou senha inválidos.' : err instanceof Error ? err.message : 'Não foi possível autenticar.')
    } finally { setBusy(false) }
  }
  return <div className="login-layout">
    <section className="login-art" aria-label="Sobre o Gennus">
      <div className="login-brand"><span className="brand-emblem" aria-hidden="true"><i /><i /><i /><i /></span><strong>gennus<span>.</span></strong></div>
      <div className="login-art-copy">
        <div className="art-tag"><span /> A NOVA FORMA DE OPERAR</div>
        <h1>Seu negócio.<br />Uma visão <em>mais clara.</em></h1>
        <p>Produtos, estoque e equipe em uma experiência feita para quem precisa decidir com precisão.</p>
        <div className="art-feature"><span className="art-feature-icon"><Layers3 size={20} /></span><span><strong>Controle sem ruído</strong><small>O dado certo, na hora de agir.</small></span><ArrowRight size={17} /></div>
      </div>
      <div className="art-decoration" aria-hidden="true"><div className="orb orb-one" /><div className="orb orb-two" /><div className="grid-sculpture"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
      <div className="login-art-footer">GENNUS 2.0 <span>DESIGNED FOR OPERATORS</span></div>
    </section>
    <main className="login-form-side">
      <div className="login-header"><span className="login-header-mark"><LockKeyhole size={15} /></span> ACESSO RESTRITO</div>
      <div className="login-form-wrap">
        <div className="login-mobile-logo"><span className="brand-emblem" aria-hidden="true"><i /><i /><i /><i /></span> gennus.</div>
        <div className="login-heading"><div className="login-hello">Bem-vindo de volta</div><h2>Entre no seu <span>workspace.</span></h2><p>Use suas credenciais corporativas para continuar.</p></div>
        <form onSubmit={submit} className="login-form">
          <div className="field"><label htmlFor="login-email">E-mail corporativo</label><input id="login-email" type="email" autoComplete="username" placeholder="voce@empresa.com" value={email} onChange={e => setEmail(e.target.value)} required maxLength={255} /></div>
          <div className="field"><label htmlFor="login-password">Senha</label><div className="password-wrap"><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Digite sua senha" value={password} onChange={e => setPassword(e.target.value)} required /><button type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
          <InlineError message={error} />
          <Button type="submit" busy={busy} className="login-submit">Entrar no Gennus <ArrowRight size={18} /></Button>
        </form>
        <div className="login-security"><ShieldCheck size={18} /><span>Sua sessão é protegida pelo servidor Laravel. O acesso respeita as permissões de sua conta.</span></div>
      </div>
      <div className="login-bottom"><span>© Gennus 2.0</span><span>Central operacional</span></div>
    </main>
  </div>
}
