import { useEffect, useRef, useState } from 'react'
import { ChevronUp } from 'lucide-react'
import { formatearTiempo } from '@/lib/videos'
import type { CapituloVideo } from '@/types'

interface Props {
  capitulos: CapituloVideo[]
  actual: number
  onElegir(segundos: number): void
  /** La lista se despliega hacia arriba (ventana pegada abajo). */
  haciaArriba: boolean
}

export function FilaCapitulos({ capitulos, actual, onElegir, haciaArriba }: Props) {
  const [abierta, setAbierta] = useState(false)
  const botonFila = useRef<HTMLButtonElement>(null)


  useEffect(() => {
    if (!abierta) return
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAbierta(false)
      botonFila.current?.focus()
    }
    document.addEventListener('keydown', alPulsar)
    return () => document.removeEventListener('keydown', alPulsar)
  }, [abierta])

  // El botón de la fila recupera el foco al plegar la lista: si no, se pierde.
  if (capitulos.length === 0) return null

  const indice = Math.min(Math.max(actual, 0), capitulos.length - 1)

  const fila = (
    <button
      key="fila"
      ref={botonFila}
      type="button"
      aria-expanded={abierta}
      onClick={() => setAbierta((a) => !a)}
      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs"
    >
      <span className="truncate">{`${capitulos[indice].titulo} · ${indice + 1}/${capitulos.length}`}</span>
      <ChevronUp aria-hidden className={`size-4 shrink-0 ${abierta ? '' : 'rotate-180'}`} />
    </button>
  )

  const lista = abierta ? (
    <ul
      key="lista"
      className={`absolute inset-x-0 max-h-60 overflow-y-auto z-20 border border-border bg-popover text-popover-foreground shadow-lg ${haciaArriba ? 'bottom-full' : 'top-full'}`}
    >
      {capitulos.map((c, i) => (
        <li key={c.segundos}>
          <button
            type="button"
            aria-current={i === indice ? 'true' : undefined}
            onClick={() => {
              onElegir(c.segundos)
              setAbierta(false)
              botonFila.current?.focus()
            }}
            className={`w-full px-3 py-1.5 text-left text-xs hover:bg-muted ${i === indice ? 'font-semibold' : ''}`}
          >
            {`${formatearTiempo(c.segundos)} ${c.titulo}`}
          </button>
        </li>
      ))}
    </ul>
  ) : null

  return <div className="relative">{haciaArriba ? [lista, fila] : [fila, lista]}</div>
}
