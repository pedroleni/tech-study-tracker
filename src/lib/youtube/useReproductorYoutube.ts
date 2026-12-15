import { useCallback, useEffect, useRef, useState } from 'react'
import { cargarApiYoutube, type ReproductorYT } from './api'

type Estado = 'cargando' | 'listo' | 'error'

const EN_REPRODUCCION = 1

export function useReproductorYoutube(
  contenedor: React.RefObject<HTMLDivElement | null>,
  youtubeId: string,
): { estado: Estado; segundos: number; saltarA(segundos: number): void } {
  const [estado, setEstado] = useState<Estado>('cargando')
  const [segundos, setSegundos] = useState(0)
  const jugador = useRef<ReproductorYT | null>(null)
  const temporizador = useRef<ReturnType<typeof setInterval> | null>(null)
  const idActual = useRef(youtubeId)

  const parar = () => {
    if (temporizador.current) clearInterval(temporizador.current)
    temporizador.current = null
  }

  useEffect(() => {
    const padre = contenedor.current
    if (!padre) return
    let activo = true
    // La API sustituye el elemento destino por un iframe: React no debe poseerlo.
    const destino = document.createElement('div')
    padre.appendChild(destino)

    cargarApiYoutube()
      .then(() => {
        if (!activo || !window.YT) return
        jugador.current = new window.YT.Player(destino, {
          host: 'https://www.youtube-nocookie.com',
          videoId: idActual.current,
          playerVars: { rel: 0, playsinline: 1 },
          events: {
            onReady: () => setEstado('listo'),
            onStateChange: (e) => {
              parar()
              if (e.data === EN_REPRODUCCION) {
                temporizador.current = setInterval(() => {
                  if (jugador.current) setSegundos(jugador.current.getCurrentTime())
                }, 1000)
              }
            },
            onError: () => setEstado('error'),
          },
        })
      })
      .catch(() => {
        if (activo) setEstado('error')
      })

    return () => {
      activo = false
      parar()
      jugador.current?.destroy()
      jugador.current = null
      destino.parentNode?.removeChild(destino)
    }
  }, [contenedor])

  useEffect(() => {
    if (idActual.current === youtubeId) return
    idActual.current = youtubeId
    jugador.current?.loadVideoById(youtubeId)
  }, [youtubeId])

  const saltarA = useCallback((s: number) => {
    jugador.current?.seekTo(s, true)
    jugador.current?.playVideo()
  }, [])

  return { estado, segundos, saltarA }
}
