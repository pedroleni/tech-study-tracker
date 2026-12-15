import { useEffect, useState } from 'react'

export interface Medida {
  ancho: number
  alto: number
}

/** Mide el elemento con ResizeObserver; devuelve null si no existe o aún no hay medida. */
export function useMedidaReal(ref: React.RefObject<HTMLElement | null>): Medida | null {
  const [medida, setMedida] = useState<Medida | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const medir = () => {
      const m = { ancho: el.offsetWidth, alto: el.offsetHeight }
      if (m.alto > 0) setMedida((p) => (p && p.alto === m.alto && p.ancho === m.ancho ? p : m))
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [ref])
  return medida
}
