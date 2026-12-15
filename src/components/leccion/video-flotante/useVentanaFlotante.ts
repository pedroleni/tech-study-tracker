import { useCallback, useEffect, useRef, useState } from 'react'
import {
  esquinaMasCercana,
  guardarPreferencias,
  leerPreferencias,
  limitarAncho,
  MARGEN,
  posicionEnEsquina,
  type Esquina,
  type Tamano,
} from './geometria'

export const ALTO_BARRA = 36
export const ALTO_FILA = 36
export const ALTO_PARTES = 29

/** Alto de lo que rodea al vídeo (barra, selector de partes y fila de capítulos): estimación. */
export function altoMarcoEstimado(hayPartes: boolean, hayFila: boolean): number {
  return ALTO_BARRA + (hayPartes ? ALTO_PARTES : 0) + (hayFila ? ALTO_FILA : 0)
}

/** Alto de la ventana: vídeo 16:9 más su marco; minimizada, solo la barra. */
export function altoVentana(ancho: number, minimizado: boolean, marco: number): number {
  if (minimizado) return ALTO_BARRA
  return Math.round((ancho * 9) / 16) + marco
}

/** Lo más arriba que puede ir la ventana: debajo del Navbar (si lo hay) más el margen. */
function margenSuperiorActual(): number {
  const nav = document.querySelector('nav[aria-label="Navegación principal"]')
  const bajoNavbar = nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0
  return bajoNavbar + MARGEN
}

function viewportActual(): Tamano {
  return { ancho: window.innerWidth, alto: window.innerHeight }
}

interface Gesto {
  tipo: 'mover' | 'tamano'
  inicioX: number
  inicioY: number
  posicion: { x: number; y: number }
  ancho: number
}

/** Quita los eventos de puntero a todos los iframes y devuelve cómo restaurarlos. */
function bloquearIframes(): () => void {
  const previos = Array.from(document.querySelectorAll('iframe')).map(
    (f) => [f, f.style.pointerEvents] as const,
  )
  previos.forEach(([f]) => (f.style.pointerEvents = 'none'))
  return () => previos.forEach(([f, valor]) => (f.style.pointerEvents = valor))
}

/** Tamaño real del viewport, actualizado en cada `resize`. */
function useViewport(): Tamano {
  const [viewport, setViewport] = useState(viewportActual)
  useEffect(() => {
    const alRedimensionar = () => setViewport(viewportActual())
    window.addEventListener('resize', alRedimensionar)
    return () => window.removeEventListener('resize', alRedimensionar)
  }, [])
  return viewport
}

/** Posición, tamaño y arrastre de la ventana flotante, con sus preferencias guardadas. */
export function useVentanaFlotante(minimizado: boolean, marco: number) {
  const viewport = useViewport()
  const margenSuperior = margenSuperiorActual()
  const [preferencias, setPreferencias] = useState(leerPreferencias)
  const [gesto, setGesto] = useState<{ x: number; y: number; ancho: number } | null>(null)
  const gestoInicial = useRef<Gesto | null>(null)
  const desbloquear = useRef<(() => void) | null>(null)

  const anchoGuardado = limitarAncho(preferencias.ancho, viewport)
  const ancho = gesto?.ancho ?? anchoGuardado
  const ventana: Tamano = { ancho, alto: altoVentana(ancho, minimizado, marco) }
  const posicion = gesto ?? posicionEnEsquina(preferencias.esquina, ventana, viewport, margenSuperior)

  const terminar = useCallback(() => {
    desbloquear.current?.()
    desbloquear.current = null
    gestoInicial.current = null
  }, [])
  useEffect(() => terminar, [terminar])

  function empezar(e: React.PointerEvent<HTMLElement>, tipo: Gesto['tipo']) {
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    desbloquear.current = bloquearIframes()
    gestoInicial.current = { tipo, inicioX: e.clientX, inicioY: e.clientY, posicion, ancho }
    setGesto({ ...posicion, ancho })
  }

  function mover(e: React.PointerEvent<HTMLElement>) {
    const g = gestoInicial.current
    if (!g) return
    const dx = e.clientX - g.inicioX
    const dy = e.clientY - g.inicioY
    if (g.tipo === 'mover') {
      setGesto({
        x: g.posicion.x + dx,
        y: Math.max(margenSuperior, g.posicion.y + dy),
        ancho: g.ancho,
      })
      return
    }
    // El asa está en el lado de la ventana que da al centro de la pantalla.
    const signo = preferencias.esquina.endsWith('izquierda') ? 1 : -1
    const nuevo = limitarAncho(g.ancho + signo * dx, viewport)
    const tamano = { ancho: nuevo, alto: altoVentana(nuevo, minimizado, marco) }
    setGesto({
      ...posicionEnEsquina(preferencias.esquina, tamano, viewport, margenSuperior),
      ancho: nuevo,
    })
  }

  function soltar() {
    const g = gestoInicial.current
    const actual = gesto
    terminar()
    setGesto(null)
    if (!g || !actual) return
    const altoActual = altoVentana(actual.ancho, minimizado, marco)
    // Al cambiar el tamaño la esquina no se toca: solo se arrastra para cambiarla.
    const esquina: Esquina =
      g.tipo === 'tamano'
        ? preferencias.esquina
        : esquinaMasCercana(
            { x: actual.x + actual.ancho / 2, y: actual.y + altoActual / 2 },
            viewport,
            margenSuperior,
          )
    const nuevas = { esquina, ancho: g.tipo === 'tamano' ? actual.ancho : preferencias.ancho }
    setPreferencias(nuevas)
    guardarPreferencias(nuevas)
  }

  return {
    ancho,
    posicion,
    esquina: preferencias.esquina,
    arrastrando: gesto !== null,
    empezar,
    mover,
    soltar,
  }
}
