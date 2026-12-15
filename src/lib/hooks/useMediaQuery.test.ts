import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONSULTA_ESCRITORIO, useMediaQuery } from './useMediaQuery'

const original = window.matchMedia

function simular(matches: boolean) {
  let oyente: ((e: MediaQueryListEvent) => void) | null = null
  const quitar = vi.fn()
  window.matchMedia = ((q: string) => ({
    matches,
    media: q,
    addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => {
      oyente = fn
    },
    removeEventListener: quitar,
  })) as unknown as typeof window.matchMedia
  return { emitir: (m: boolean) => oyente?.({ matches: m } as MediaQueryListEvent), quitar }
}

afterEach(() => {
  window.matchMedia = original
})

describe('useMediaQuery', () => {
  it('devuelve el valor inicial de matches', () => {
    simular(true)
    const { result } = renderHook(() => useMediaQuery('(min-width: 1px)'))
    expect(result.current).toBe(true)
  })

  it('se actualiza con el evento change', () => {
    const sim = simular(false)
    const { result } = renderHook(() => useMediaQuery('(min-width: 1px)'))
    expect(result.current).toBe(false)
    act(() => sim.emitir(true))
    expect(result.current).toBe(true)
  })

  it('quita el oyente al desmontar', () => {
    const sim = simular(false)
    const { unmount } = renderHook(() => useMediaQuery('(min-width: 1px)'))
    unmount()
    expect(sim.quitar).toHaveBeenCalled()
  })

  it('exporta la consulta de escritorio', () => {
    expect(CONSULTA_ESCRITORIO).toBe('(min-width: 1024px) and (pointer: fine)')
  })
})
