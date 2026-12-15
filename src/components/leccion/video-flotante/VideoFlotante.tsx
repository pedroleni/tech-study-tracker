import { useEffect, useRef, useState } from 'react'
import { GripHorizontal, Minimize2, Maximize2, MoveDiagonal2, X } from 'lucide-react'
import { CONSULTA_ESCRITORIO, useMediaQuery } from '@/lib/hooks/useMediaQuery'
import { useReproductorYoutube } from '@/lib/youtube/useReproductorYoutube'
import { capituloActual } from '@/lib/videos'
import type { VideoLeccion } from '@/types'
import { FilaCapitulos } from './FilaCapitulos'
import {
  ALTO_BARRA,
  altoMarcoEstimado,
  altoVentana,
  useVentanaFlotante,
} from './useVentanaFlotante'
import { useMedidaReal } from './useMedidaReal'

interface Props {
  videos: VideoLeccion[]
  tituloLeccion: string
  minimizado: boolean
  onMinimizar(m: boolean): void
  onCerrar(): void
}

interface PropsCuerpo {
  videos: VideoLeccion[]
  indice: number
  onElegirParte(i: number): void
  minimizado: boolean
  escritorio: boolean
  haciaArriba: boolean
  contenedor: React.RefObject<HTMLDivElement | null>
  estado: 'cargando' | 'listo' | 'error'
  segundos: number
  onSaltar(s: number): void
}

/** Selector de partes, reproductor y capítulos; oculto (no desmontado) al minimizar. */
function CuerpoVideo({
  videos,
  indice,
  onElegirParte,
  minimizado,
  escritorio,
  haciaArriba,
  contenedor,
  estado,
  segundos,
  onSaltar,
}: PropsCuerpo) {
  const video = videos[Math.min(indice, videos.length - 1)]
  return (
    <div hidden={minimizado}>
      {videos.length > 1 ? (
        <div className="flex flex-wrap gap-1 border-b border-border px-2 py-1">
          {videos.map((v, i) => (
            <button
              key={v.youtubeId}
              type="button"
              aria-pressed={i === indice}
              onClick={() => onElegirParte(i)}
              className={`rounded px-2 py-0.5 text-xs ${i === indice ? 'bg-slate-900 text-white' : 'hover:bg-black/10'}`}
            >
              {v.titulo ?? `Parte ${i + 1}`}
            </button>
          ))}
        </div>
      ) : null}

      <div className={`mx-auto aspect-video w-full bg-black ${escritorio ? '' : 'max-w-sm'}`}>
        <div
          ref={contenedor}
          hidden={estado === 'error'}
          className="size-full [&>iframe]:size-full"
        />
        {estado === 'error' ? (
          <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-white">
            <p>Este vídeo no se puede ver aquí.</p>
            <a
              href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Abrir en YouTube
            </a>
          </div>
        ) : null}
      </div>

      <FilaCapitulos
        capitulos={video.capitulos}
        actual={capituloActual(video.capitulos, segundos)}
        onElegir={onSaltar}
        haciaArriba={haciaArriba}
      />
    </div>
  )
}

export function VideoFlotante({ videos, tituloLeccion, minimizado, onMinimizar, onCerrar }: Props) {
  const escritorio = useMediaQuery(CONSULTA_ESCRITORIO)
  const [indice, setIndice] = useState(0)
  const video = videos[Math.min(indice, videos.length - 1)]
  const contenedor = useRef<HTMLDivElement>(null)
  const { estado, segundos, saltarA } = useReproductorYoutube(contenedor, video.youtubeId)

  const region = useRef<HTMLElement>(null)
  const medida = useMedidaReal(region)
  const estimado = altoMarcoEstimado(videos.length > 1, video.capitulos.length > 0)
  // Con la ventana desplegada, el marco real es lo que sobra del vídeo 16:9.
  const marcoMedido = medida ? medida.alto - Math.round((medida.ancho * 9) / 16) : 0
  const marco = !minimizado && marcoMedido >= ALTO_BARRA ? marcoMedido : estimado
  const { ancho, posicion, esquina, arrastrando, empezar, mover, soltar } = useVentanaFlotante(
    minimizado,
    marco,
  )
  const haciaArriba = esquina.startsWith('abajo')

  // En móvil la barra fija tapa el final de la página: se reserva ese hueco.
  useEffect(() => {
    if (escritorio) return
    const anchoVideo = Math.min(window.innerWidth, 384)
    const altoBarra = medida?.alto ?? altoVentana(anchoVideo, minimizado, estimado)
    const previo = document.body.style.paddingBottom
    document.body.style.paddingBottom = `${altoBarra}px`
    return () => {
      document.body.style.paddingBottom = previo
    }
  }, [escritorio, minimizado, estimado, medida])

  const claseRegion = escritorio
    ? 'fixed left-0 top-0 z-30 rounded-lg border border-border bg-white text-slate-900 shadow-xl transition-transform duration-200 motion-reduce:transition-none'
    : 'fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white text-slate-900 shadow-xl'
  const estiloRegion: React.CSSProperties = escritorio
    ? {
        width: ancho,
        transform: `translate(${posicion.x}px, ${posicion.y}px)`,
        transition: arrastrando ? 'none' : undefined,
      }
    : {}
  const claseHandleTamano = `absolute z-10 flex size-6 touch-none items-center justify-center ${
    esquina.endsWith('izquierda') ? 'right-0' : 'left-0'
  } ${esquina.startsWith('arriba') ? 'bottom-0' : 'top-9'} cursor-nwse-resize opacity-70`

  const botonBarra = 'inline-flex size-7 items-center justify-center rounded hover:bg-black/10'

  return (
    <section
      ref={region}
      aria-label="Vídeo de la lección"
      className={claseRegion}
      style={estiloRegion}
    >
      <div
        className="flex items-center gap-1 border-b border-border px-1"
        style={{ height: ALTO_BARRA }}
      >
        {escritorio ? (
          <button
            type="button"
            aria-label="Mover la ventana del vídeo"
            onPointerDown={(e) => empezar(e, 'mover')}
            onPointerMove={mover}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            className="inline-flex size-7 cursor-grab touch-none items-center justify-center rounded hover:bg-black/10 active:cursor-grabbing"
          >
            <GripHorizontal aria-hidden className="size-4" />
          </button>
        ) : null}
        <span className="min-w-0 flex-1 truncate text-xs font-medium">{tituloLeccion}</span>
        <button
          type="button"
          aria-label={minimizado ? 'Restaurar vídeo' : 'Minimizar vídeo'}
          onClick={() => onMinimizar(!minimizado)}
          className={botonBarra}
        >
          {minimizado ? (
            <Maximize2 aria-hidden className="size-4" />
          ) : (
            <Minimize2 aria-hidden className="size-4" />
          )}
        </button>
        <button type="button" aria-label="Cerrar vídeo" onClick={onCerrar} className={botonBarra}>
          <X aria-hidden className="size-4" />
        </button>
      </div>

      <CuerpoVideo
        videos={videos}
        indice={indice}
        onElegirParte={setIndice}
        minimizado={minimizado}
        escritorio={escritorio}
        haciaArriba={haciaArriba}
        contenedor={contenedor}
        estado={estado}
        segundos={segundos}
        onSaltar={saltarA}
      />

      {escritorio && !minimizado ? (
        <button
          type="button"
          aria-label="Cambiar el tamaño del vídeo"
          onPointerDown={(e) => empezar(e, 'tamano')}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          className={claseHandleTamano}
        >
          <MoveDiagonal2 aria-hidden className="size-4 text-white drop-shadow" />
        </button>
      ) : null}
    </section>
  )
}
