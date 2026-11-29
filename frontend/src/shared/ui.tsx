import { AlertCircle, AlertTriangle, ArrowRight, Check, ChevronLeft, ChevronRight, LoaderCircle, RotateCcw, Search, ShieldAlert, X } from 'lucide-react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import type { Pagination } from './types'

export function Button({ children, variant = 'primary', busy, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'quiet'; busy?: boolean }) {
  return <button {...props} disabled={busy || props.disabled} className={['btn', 'btn-' + variant, props.className].filter(Boolean).join(' ')}>
    {busy ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : null}{children}
  </button>
}
export function PageHeader({ title, description, action, overline }: { title: string; description?: string; action?: ReactNode; overline?: string }) {
  return <div className="page-header">
    <div><p className="page-overline">{overline ?? 'GENNUS / OPERAÇÃO'}</p><h1>{title}</h1>{description ? <p className="page-description">{description}</p> : null}</div>
    {action && <div className="page-actions">{action}</div>}
  </div>
}
export function Panel({ title, description, children, action, className = '' }: { title?: string; description?: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return <section className={'panel ' + className}>
    {(title || action) && <div className="panel-heading"><div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{action}</div>}
    {children}
  </section>
}
export function Badge({ children, variant = 'neutral' }: { children: ReactNode; variant?: 'success' | 'danger' | 'warning' | 'neutral' | 'purple' }) {
  return <span className={'badge badge-' + variant}><span className="badge-dot" aria-hidden="true" />{children}</span>
}
export function StateBlock({ title, message, kind = 'empty', onRetry }: { title: string; message: string; kind?: 'error' | 'empty' | 'denied' | 'loading'; onRetry?: () => void }) {
  const Icon = kind === 'denied' ? ShieldAlert : kind === 'error' ? AlertTriangle : kind === 'loading' ? LoaderCircle : Search
  return <div className={'state-block state-' + kind} role={kind === 'error' ? 'alert' : 'status'}>
    <div className="state-icon"><Icon size={24} className={kind === 'loading' ? 'spin' : ''} /></div>
    <h2>{title}</h2><p>{message}</p>
    {onRetry && <Button variant="secondary" onClick={onRetry}><RotateCcw size={16} /> Tentar novamente</Button>}
  </div>
}
export function Notice({ message, variant = 'success' }: { message: string | null | undefined; variant?: 'success' | 'error' }) {
  return message ? <div role={variant === 'error' ? 'alert' : 'status'} className={'notice notice-' + variant}>{variant === 'error' ? <AlertCircle size={16} /> : <Check size={16} />}{message}</div> : null
}
export function InlineError({ message }: { message: string | undefined | null }) {
  return message ? <div role="alert" className="inline-error"><AlertCircle size={16} />{message}</div> : null
}
export function Field({ label, error, id, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  const actualId = id ?? props.name
  return <div className="field">
    <label htmlFor={actualId}>{label}</label>
    <input id={actualId} aria-invalid={!!error} aria-describedby={error ? actualId + '-error' : hint ? actualId + '-hint' : undefined} {...props} />
    {hint && !error ? <small id={actualId + '-hint'}>{hint}</small> : null}
    {error && <span className="field-error" id={actualId + '-error'} role="alert">{error}</span>}
  </div>
}
export function Pager({ pagination, onPage }: { pagination: Pagination; onPage: (page: number) => void }) {
  const { pagina_atual: current, ultima_pagina: last, total } = pagination
  return <div className="pager">
    <span>{total.toLocaleString('pt-BR')} registros · página {current} de {Math.max(1, last)}</span>
    <div className="pager-controls">
      <Button variant="quiet" onClick={() => onPage(current - 1)} disabled={current <= 1} aria-label="Página anterior"><ChevronLeft size={17} /></Button>
      <Button variant="quiet" onClick={() => onPage(current + 1)} disabled={current >= last} aria-label="Próxima página"><ChevronRight size={17} /></Button>
    </div>
  </div>
}
export function ConfirmDialog({ open, title, message, busy, onCancel, onConfirm, destructive = false }: {
  open: boolean; title: string; message: string; busy?: boolean; onCancel: () => void; onConfirm: () => void; destructive?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return <dialog ref={ref} className="dialog" onClose={onCancel} onCancel={(event) => busy && event.preventDefault()} aria-labelledby="confirm-title">
    <div className="dialog-symbol"><AlertTriangle size={23} /></div>
    <h2 id="confirm-title">{title}</h2><p>{message}</p>
    <div className="dialog-actions">
      <Button variant="secondary" disabled={busy} onClick={onCancel}><X size={16} /> Cancelar</Button>
      <Button variant={destructive ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}><Check size={16} /> Confirmar</Button>
    </div>
  </dialog>
}
export function ActionLink({ to, label }: { to: string; label: string }) {
  // For contextual paths, regular links let React Router handle navigation at shell level.
  return <a className="action-link" href={to}>{label}<ArrowRight size={15} /></a>
}
