import { describe, expect, it } from 'vitest'
import { formatGuaranies, normalizeCurrency } from '@/lib/format'

describe('formatGuaranies', () => {
  it('usa punto como separador de miles y sin decimales', () => {
    expect(formatGuaranies(10000)).toBe('Gs. 10.000')
    expect(formatGuaranies(4500.4)).toBe('Gs. 4.500')
    expect(formatGuaranies(500)).toBe('Gs. 500')
    expect(formatGuaranies(1234567)).toBe('Gs. 1.234.567')
  })
})

describe('normalizeCurrency', () => {
  it('convierte $ con decimales del backend', () => {
    expect(normalizeCurrency('El azúcar cuesta $10000.0.')).toBe('El azúcar cuesta Gs. 10.000.')
  })

  it('convierte montos ya agrupados y con espacio', () => {
    expect(normalizeCurrency('Cuesta $ 10.000 el kg')).toBe('Cuesta Gs. 10.000 el kg')
    expect(normalizeCurrency('Total $1,234,567')).toBe('Total Gs. 1.234.567')
  })

  it('convierte varios montos en el mismo texto', () => {
    expect(normalizeCurrency('Venta $4500 y compra $3000.00')).toBe('Venta Gs. 4.500 y compra Gs. 3.000')
  })

  it('quita decimales de montos que ya están en Gs.', () => {
    expect(normalizeCurrency('Gs. 10000.0')).toBe('Gs. 10.000')
    expect(normalizeCurrency('Gs 10.000,00')).toBe('Gs. 10.000')
    expect(normalizeCurrency('Cuesta Gs. 4.500,50 el kg')).toBe('Cuesta Gs. 4.501 el kg')
    expect(normalizeCurrency('$10,000.00')).toBe('Gs. 10.000')
  })

  it('no toca texto sin montos ni montos ya en Gs.', () => {
    expect(normalizeCurrency('Hola, ¿en qué te ayudo?')).toBe('Hola, ¿en qué te ayudo?')
    expect(normalizeCurrency('Gs. 10.000')).toBe('Gs. 10.000')
  })
})
