export const count = (value: number) => new Intl.NumberFormat('pt-BR').format(value)
export const dateTime = (value: string | undefined | null) =>
  value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Não informado'
export function decimal(value: string, places = 3): string {
  // Conversão somente para apresentação; nunca usar Number/float para regra monetária.
  if (!/^\d+(\.\d+)?$/.test(value)) return '—'
  const [int, fraction = ''] = value.split('.')
  const digits = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return digits + (places ? ',' + fraction.padEnd(places, '0').slice(0, places) : '')
}
export function currency(value: string): string {
  return value && /^\d+(\.\d{1,2})?$/.test(value) ? 'R$ ' + decimal(value, 2) : 'Não disponível'
}
export function initials(value: string): string {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('')
}
export function normalized(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}
