import { useEffect, useState } from 'react'

export const CONSULTA_ESCRITORIO = '(min-width: 1024px) and (pointer: fine)'

/** Devuelve si la consulta CSS coincide ahora y se actualiza al cambiar. */
export function useMediaQuery(consulta: string): boolean {
  const [coincide, setCoincide] = useState(() => window.matchMedia(consulta).matches)

  useEffect(() => {
    const lista = window.matchMedia(consulta)
    const alCambiar = (e: MediaQueryListEvent) => setCoincide(e.matches)
    lista.addEventListener('change', alCambiar)
    return () => lista.removeEventListener('change', alCambiar)
  }, [consulta])

  return coincide
}
