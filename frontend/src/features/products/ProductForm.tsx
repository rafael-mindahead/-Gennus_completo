import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, Barcode, FilePenLine, PackagePlus, Save, ShieldCheck } from 'lucide-react'
import { ApiError, createProduct, getProduct, updateProduct } from '../../shared/api'
import { decimal } from '../../shared/format'
import { Badge, Button, ConfirmDialog, Field, InlineError, PageHeader, Panel, StateBlock } from '../../shared/ui'
import { useUnsavedNavigation } from '../../shared/useUnsavedNavigation'
import { useAuth } from '../auth/AuthContext'

const money = /^\d{1,10}(\.\d{1,2})?$/
const stock = /^\d{1,9}(\.\d{1,3})?$/
const barcode = /^(\d{8}|\d{12,14})$/
const schema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome.').max(120, 'Máximo de 120 caracteres.'),
  categoria: z.string().max(120, 'Máximo de 120 caracteres.'),
  unidade: z.enum(['un', 'kg', 'L']),
  custo: z.string().regex(money, 'Use até 10 dígitos e 2 casas, ex.: 1234.50.'),
  preco: z.string().regex(money, 'Use até 10 dígitos e 2 casas, ex.: 1234.50.'),
  estoque: z.string().regex(stock, 'Use até 9 dígitos e 3 casas, ex.: 10.000.'),
  codigo_barras: z.string().refine(v => !v || barcode.test(v), 'Use 8, 12, 13 ou 14 dígitos.'),
})
type Values = z.infer<typeof schema>
const blank: Values = { nome: '', categoria: '', unidade: 'un', custo: '0.00', preco: '0.00', estoque: '0.000', codigo_barras: '' }

function canonical(raw: string): string {
  const value = raw.trim().replace(/\s/g, '')
  // O campo aceita vírgula no input, mas enviamos sempre string decimal canônica.
  return value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value
}
export default function ProductForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const { has } = useAuth()
  const canWrite = has('produtos.gravar')
  const navigate = useNavigate()
  const client = useQueryClient()
  const [error, setError] = useState('')
  const productQuery = useQuery({ queryKey: ['product', id], queryFn: () => getProduct(id!), enabled: editing })
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: blank, mode: 'onBlur' })
  const { register, reset, setValue, formState: { errors, isDirty } } = form
  // Normalizar no estado do RHF também: enviar com Enter não depende do onBlur.
  const costField = register('custo', { setValueAs: canonical })
  const priceField = register('preco', { setValueAs: canonical })
  const stockField = register('estoque', { setValueAs: canonical })

  useEffect(() => {
    // Não sobrescrever edições locais quando o TanStack Query revalidar ao focar a aba.
    if (productQuery.data && !isDirty) {
      const p = productQuery.data
      reset({
        nome: p.nome, categoria: p.categoria ?? '', unidade: p.unidade,
        custo: p.custo, preco: p.preco, estoque: p.estoque, codigo_barras: p.codigo_barras ?? '',
      })
    }
  }, [productQuery.data, reset, isDirty])

  const mutation = useMutation({
    mutationFn: (values: Values) => {
      if (editing && id) return updateProduct(id, values)
      return createProduct(values)
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['products'] }),
        client.invalidateQueries({ queryKey: ['dashboard'] }),
      ])
      navigate('/produtos', { replace: true })
    },
    onError: (reason) => {
      setError(reason instanceof ApiError ? reason.message : 'Operação não confirmada. Reconsulte o catálogo antes de repetir.')
    },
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
    navigate('/produtos')
  }

  if (!editing && !canWrite) return <StateBlock kind="denied" title="Acesso restrito" message="Sua conta não tem permissão para cadastrar produtos." />

  return <div className="page-fade">
    <Link to="/produtos" className="back-link"><ArrowLeft size={17} /> Voltar ao catálogo</Link>
    <PageHeader overline={editing ? 'CATÁLOGO / DETALHE' : 'CATÁLOGO / CADASTRO'} title={editing ? 'Detalhe do produto' : 'Novo produto'} description={editing ? 'Atualize o cadastro sem interferir nas movimentações de estoque.' : 'Adicione um produto à operação com as validações oficiais do Laravel.'} />
    {editing && productQuery.isPending ? <StateBlock kind="loading" title="Consultando produto" message="Buscando cadastro e saldo oficial." /> :
      editing && (productQuery.isError || !productQuery.data) ? <StateBlock kind="error" title="Não foi possível consultar" message={productQuery.error instanceof Error ? productQuery.error.message : 'Produto indisponível'} onRetry={() => void productQuery.refetch()} /> :
      <div className="form-layout">
        <Panel className="form-panel">
          <div className="form-section-head"><span className="form-icon"><FilePenLine size={20}/></span><div><h2>Dados do produto</h2><p>Informações utilizadas no catálogo operacional.</p></div></div>
          <form id="product-form" onSubmit={form.handleSubmit(values => { setError(''); mutation.mutate(values) })} noValidate>
            <div className="form-field-grid">
              <Field label="Nome do produto" id="nome" placeholder="Ex.: Teclado mecânico" maxLength={120} disabled={!canWrite} {...register('nome')} error={errors.nome?.message} className="field-wide" />
              <Field label="Categoria" id="categoria" placeholder="Ex.: Periféricos" maxLength={120} disabled={!canWrite} {...register('categoria')} error={errors.categoria?.message} />
              <div className="field"><label htmlFor="unidade">Unidade de medida</label>{editing ? <input id="unidade" type="text" readOnly aria-readonly="true" {...register('unidade')} /> : <select id="unidade" aria-invalid={!!errors.unidade} disabled={!canWrite} {...register('unidade')}><option value="un">Unidade (un)</option><option value="kg">Quilograma (kg)</option><option value="L">Litro (L)</option></select>}{errors.unidade && <span className="field-error" role="alert">{errors.unidade.message}</span>}</div>
              {canWrite && <Field label="Custo (R$)" id="custo" type="text" inputMode="decimal" placeholder="0,00" disabled={!canWrite} {...costField} onBlur={e => { void costField.onBlur(e); setValue('custo', canonical(e.target.value), { shouldValidate: true }) }} error={errors.custo?.message} />}
              {canWrite && <Field label="Preço de venda (R$)" id="preco" type="text" inputMode="decimal" placeholder="0,00" disabled={!canWrite} {...priceField} onBlur={e => { void priceField.onBlur(e); setValue('preco', canonical(e.target.value), { shouldValidate: true }) }} error={errors.preco?.message} />}
              <Field label="Código de barras" id="codigo_barras" type="text" inputMode="numeric" placeholder="Ex.: 0789000012345" disabled={!canWrite} {...register('codigo_barras')} error={errors.codigo_barras?.message} hint="Campo textual; zeros iniciais são preservados." />
              <Field label={editing ? 'Estoque oficial (somente leitura)' : 'Estoque inicial'} id="estoque" type="text" inputMode="decimal" placeholder="0,000" readOnly={editing} disabled={!canWrite} {...stockField} onBlur={e => { void stockField.onBlur(e); if (!editing) setValue('estoque', canonical(e.target.value), { shouldValidate: true }) }} error={errors.estoque?.message} />
            </div>
            <InlineError message={error} />
            {canWrite && <div className="form-actions"><Button variant="secondary" type="button" onClick={leaveForm}>Cancelar</Button><Button busy={mutation.isPending} type="submit"><Save size={17}/>{editing ? 'Salvar alterações' : 'Cadastrar produto'}</Button></div>}
          </form>
        </Panel>
        <aside className="form-sidebar">
          <div className="form-side-card"><span className="aside-symbol"><PackagePlus size={22}/></span><h3>{editing ? 'Saldo protegido' : 'Cadastro consciente'}</h3><p>{editing ? 'O estoque é apenas referência para detectar alterações concorrentes. O Laravel pode recusar a edição quando o saldo mudar.' : 'Preço e custo são enviados como strings decimais para evitar conversões numéricas no navegador.'}</p>{editing && productQuery.data && <div className="reference-stock"><span>Saldo carregado</span><strong>{decimal(productQuery.data.estoque, 3)} {productQuery.data.unidade}</strong><Badge variant="purple">Origem: Laravel</Badge></div>}</div>
          <div className="security-note"><ShieldCheck size={18}/><p>A autorização, unicidade do código de barras e integridade do estoque são verificadas no servidor. Este formulário não envia eventos ao Worker Go.</p></div>
          <div className="form-help"><Barcode size={18} /><p>Códigos de barras permanecem como texto, inclusive quando começam com zero.</p></div>
          {!canWrite && <div className="form-help"><ArrowRight size={18} /><p>Seu perfil permite apenas a consulta. As ações de edição estão desativadas.</p></div>}
        </aside>
      </div>
    }
    <ConfirmDialog open={navigation.blocked} title="Descartar alterações não salvas?" message="Os dados digitados serão perdidos se você sair desta página." onCancel={navigation.cancel} onConfirm={navigation.proceed} destructive />
  </div>
}
