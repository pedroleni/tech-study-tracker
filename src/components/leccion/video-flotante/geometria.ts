// Geometría de la ventana flotante del vídeo y sus preferencias guardadas.
// El alto lo calcula quien llama (16:9 a partir del ancho).

export type Esquina = 'arriba-izquierda' | 'arriba-derecha' | 'abajo-izquierda' | 'abajo-derecha'

export interface Tamano {
  ancho: number
  alto: number
}

export const MARGEN = 16
export const ANCHO_MIN = 280
export const ANCHO_MAX = 640
export const ANCHO_INICIAL = 360

const CLAVE = 'tst:video-flotante'
const ESQUINA_INICIAL: Esquina = 'abajo-derecha'
const ESQUINAS: readonly Esquina[] = [
  'arriba-izquierda',
  'arriba-derecha',
  'abajo-izquierda',
  'abajo-derecha',
]

/**
 * `margenSuperior` es lo mínimo que la ventana debe distar del borde de arriba
 * (alto del Navbar más el margen): la mitad útil de la pantalla empieza ahí.
 */
export function esquinaMasCercana(
  centro: { x: number; y: number },
  viewport: Tamano,
  margenSuperior = 0,
): Esquina {
  const vertical = centro.y < (margenSuperior + viewport.alto) / 2 ? 'arriba' : 'abajo'
  const horizontal = centro.x < viewport.ancho / 2 ? 'izquierda' : 'derecha'
  return `${vertical}-${horizontal}`
}

export function posicionEnEsquina(
  esquina: Esquina,
  ventana: Tamano,
  viewport: Tamano,
  margenSuperior = MARGEN,
): { x: number; y: number } {
  const minimoY = Math.max(MARGEN, margenSuperior)
  const x = esquina.endsWith('izquierda') ? MARGEN : viewport.ancho - ventana.ancho - MARGEN
  const y = esquina.startsWith('arriba') ? minimoY : viewport.alto - ventana.alto - MARGEN
  return { x: Math.max(MARGEN, x), y: Math.max(minimoY, y) }
}

export function limitarAncho(ancho: number, viewport: Tamano): number {
  const maximo = Math.max(ANCHO_MIN, Math.min(ANCHO_MAX, viewport.ancho - 2 * MARGEN))
  return Math.min(maximo, Math.max(ANCHO_MIN, ancho))
}

export function leerPreferencias(): { esquina: Esquina; ancho: number } {
  const porDefecto = { esquina: ESQUINA_INICIAL, ancho: ANCHO_INICIAL }
  try {
    const crudo = localStorage.getItem(CLAVE)
    if (!crudo) return porDefecto
    const datos: unknown = JSON.parse(crudo)
    if (typeof datos !== 'object' || datos === null) return porDefecto
    const { esquina, ancho } = datos as { esquina?: unknown; ancho?: unknown }
    return {
      esquina: ESQUINAS.includes(esquina as Esquina) ? (esquina as Esquina) : ESQUINA_INICIAL,
      ancho:
        typeof ancho === 'number' && Number.isFinite(ancho)
          ? Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, ancho))
          : ANCHO_INICIAL,
    }
  } catch {
    return porDefecto
  }
}

export function guardarPreferencias(p: { esquina: Esquina; ancho: number }): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ esquina: p.esquina, ancho: p.ancho }))
  } catch {
    // Almacenamiento bloqueado o lleno: la preferencia simplemente no persiste.
  }
}
