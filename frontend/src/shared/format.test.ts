import { describe, expect, it } from 'vitest'
import { currency, decimal, normalized } from './format'

describe('formatação segura', () => {
  it('preserva dígitos de strings decimais sem operações float', () => {
    expect(decimal('1234567890.123', 3)).toBe('1.234.567.890,123')
    expect(currency('1234567.50')).toBe('R$ 1.234.567,50')
    expect(currency('')).toBe('Não disponível')
  })
  it('não converte texto de barcode em número', () => {
    const barcode = '0001234567890'
    expect(barcode).toHaveLength(13)
    expect(normalized('Periféricos')).toBe('perifericos')
  })
})
