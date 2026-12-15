import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  esquinaMasCercana,
  guardarPreferencias,
  leerPreferencias,
  limitarAncho,
  posicionEnEsquina,
} from './geometria'

const VP = { ancho: 1440, alto: 900 }
const CLAVE = 'tst:video-flotante'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('esquinaMasCercana', () => {
  it('elige arriba-izquierda y abajo-derecha', () => {
    expect(esquinaMasCercana({ x: 100, y: 100 }, VP)).toBe('arriba-izquierda')
    expect(esquinaMasCercana({ x: 1300, y: 800 }, VP)).toBe('abajo-derecha')
  })
  it('con margen superior reparte la mitad útil, no la del viewport', () => {
    // Zona útil: 77..900; su mitad es 488,5.
    expect(esquinaMasCercana({ x: 100, y: 480 }, VP, 77)).toBe('arriba-izquierda')
    expect(esquinaMasCercana({ x: 100, y: 490 }, VP, 77)).toBe('abajo-izquierda')
  })
  it('elige las otras dos esquinas', () => {
    expect(esquinaMasCercana({ x: 1300, y: 100 }, VP)).toBe('arriba-derecha')
    expect(esquinaMasCercana({ x: 100, y: 800 }, VP)).toBe('abajo-izquierda')
  })
})

describe('posicionEnEsquina', () => {
  const v = { ancho: 360, alto: 260 }
  it('abajo-derecha', () => {
    expect(posicionEnEsquina('abajo-derecha', v, VP)).toEqual({ x: 1064, y: 624 })
  })
  it('las demás esquinas', () => {
    expect(posicionEnEsquina('arriba-izquierda', v, VP)).toEqual({ x: 16, y: 16 })
    expect(posicionEnEsquina('arriba-derecha', v, VP)).toEqual({ x: 1064, y: 16 })
    expect(posicionEnEsquina('abajo-izquierda', v, VP)).toEqual({ x: 16, y: 624 })
  })
  it('en las esquinas de arriba respeta el margen superior (alto del Navbar + margen)', () => {
    expect(posicionEnEsquina('arriba-izquierda', v, VP, 77)).toEqual({ x: 16, y: 77 })
    expect(posicionEnEsquina('arriba-derecha', v, VP, 77)).toEqual({ x: 1064, y: 77 })
    expect(posicionEnEsquina('abajo-derecha', v, VP, 77)).toEqual({ x: 1064, y: 624 })
  })
  it('nunca baja de MARGEN si el viewport es menor que la ventana', () => {
    const peq = { ancho: 300, alto: 200 }
    for (const e of ['arriba-izquierda', 'arriba-derecha', 'abajo-izquierda', 'abajo-derecha'] as const) {
      const p = posicionEnEsquina(e, v, peq)
      expect(p.x).toBeGreaterThanOrEqual(16)
      expect(p.y).toBeGreaterThanOrEqual(16)
    }
  })
})

describe('limitarAncho', () => {
  it('limita por debajo y por arriba', () => {
    expect(limitarAncho(100, VP)).toBe(280)
    expect(limitarAncho(900, VP)).toBe(640)
    expect(limitarAncho(400, VP)).toBe(400)
  })
  it('el máximo depende del viewport', () => {
    expect(limitarAncho(900, { ancho: 500, alto: 800 })).toBe(468)
  })
  it('con un viewport diminuto gana el mínimo', () => {
    expect(limitarAncho(400, { ancho: 200, alto: 800 })).toBe(280)
  })
})

describe('leerPreferencias', () => {
  const porDefecto = { esquina: 'abajo-derecha', ancho: 360 }
  it('sin nada guardado devuelve los valores por defecto', () => {
    expect(leerPreferencias()).toEqual(porDefecto)
  })
  it('con JSON roto devuelve los valores por defecto', () => {
    localStorage.setItem(CLAVE, '{roto')
    expect(leerPreferencias()).toEqual(porDefecto)
  })
  it('esquina inválida cae al valor por defecto y el ancho se limita', () => {
    localStorage.setItem(CLAVE, JSON.stringify({ esquina: 'centro', ancho: 9000 }))
    expect(leerPreferencias()).toEqual({ esquina: 'abajo-derecha', ancho: 640 })
  })
  it('lee valores válidos', () => {
    localStorage.setItem(CLAVE, JSON.stringify({ esquina: 'arriba-izquierda', ancho: 500 }))
    expect(leerPreferencias()).toEqual({ esquina: 'arriba-izquierda', ancho: 500 })
  })
  it('ancho no numérico cae al valor por defecto', () => {
    localStorage.setItem(CLAVE, JSON.stringify({ esquina: 'arriba-derecha', ancho: 'x' }))
    expect(leerPreferencias()).toEqual({ esquina: 'arriba-derecha', ancho: 360 })
  })
  it('si getItem lanza no propaga el error', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(leerPreferencias()).toEqual(porDefecto)
  })
})

describe('guardarPreferencias', () => {
  it('escribe JSON en la clave', () => {
    guardarPreferencias({ esquina: 'arriba-derecha', ancho: 400 })
    expect(JSON.parse(localStorage.getItem(CLAVE) as string)).toEqual({ esquina: 'arriba-derecha', ancho: 400 })
  })
  it('no lanza si setItem lanza', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('lleno')
    })
    expect(() => guardarPreferencias({ esquina: 'abajo-derecha', ancho: 360 })).not.toThrow()
  })
})
