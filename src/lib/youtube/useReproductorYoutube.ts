import { useCallback, useEffect, useRef, useState } from 'react'
import { cargarApiYoutube, type ReproductorYT } from './api'

type Estado = 'cargando' | 'listo' | 'error'

const EN_REPRODUCCION = 1

/** Aplica lo que se pidió antes de que el reproductor estuviera listo. */
function aplicarPendiente(
  j: ReproductorYT,
  cargado: { current: string },
  actual: string,
  salto: { current: number | null },
) {
  if (cargado.current !== actual) {
    cargado.current = actual
    j.loadVideoById(actual)
  }
  if (salto.current !== null) {
    j.seekTo(salto.current, true)
    j.playVideo()
    salto.current = null
  }
}

/** Consulta el segundo actual cada segundo mientras se reproduce. */
function useCronometro(
  jugador: React.RefObject<ReproductorYT | null>,
  alCambiar: (s: number) => void,
) {
  const temporizador = useRef<ReturnType<typeof setInterval> | null>(null)
  const parar = useCallback(() => {
    if (temporizador.current) clearInterval(temporizador.current)
    temporizador.current = null
  }, [])
  const iniciar = useCallback(() => {
    parar()
    temporizador.current = setInterval(() => {
      if (jugador.current) alCambiar(jugador.current.getCurrentTime())
    }, 1000)
  }, [jugador, alCambiar, parar])
  return { iniciar, parar }
}

export function useReproductorYoutube(
  contenedor: React.RefObject<HTMLDivElement | null>,
  youtubeId: string,
): { estado: Estado; segundos: number; saltarA(segundos: number): void } {
  const [estado, setEstado] = useState<Estado>('cargando')
  const [segundos, setSegundos] = useState(0)
  const jugador = useRef<ReproductorYT | null>(null)
  const { iniciar, parar } = useCronometro(jugador, setSegundos)
  const idActual = useRef(youtubeId)
  const idCargado = useRef(youtubeId)
  const construido = useRef<ReproductorYT | null>(null)
  const saltoPendiente = useRef<number | null>(null)
  const [idPrevio, setIdPrevio] = useState(youtubeId)

  // Al cambiar de vídeo se reinicia el estado (ajuste durante el render).
  if (idPrevio !== youtubeId) {
    setIdPrevio(youtubeId)
    setSegundos(0)
    setEstado((e) => (e === 'listo' || e === 'error' ? 'cargando' : e))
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
        idCargado.current = idActual.current
        construido.current = new window.YT.Player(destino, {
          host: 'https://www.youtube-nocookie.com',
          videoId: idActual.current,
          playerVars: { rel: 0, playsinline: 1 },
          events: {
            onReady: () => {
              // Los métodos de control solo existen desde onReady.
              jugador.current = construido.current
              if (jugador.current)
                aplicarPendiente(jugador.current, idCargado, idActual.current, saltoPendiente)
              setEstado('listo')
            },
            onStateChange: (e) => {
              setEstado((x) => (x === 'cargando' ? 'listo' : x))
              // Pausa o búsqueda: se lee el tiempo una vez para no esperar al cronómetro.
              if (jugador.current) setSegundos(jugador.current.getCurrentTime())
              if (e.data === EN_REPRODUCCION) iniciar()
              else parar()
            },
            onError: () => setEstado('error'),
          },
        })
      })
      .catch(() => activo && setEstado('error'))

    return () => {
      activo = false
      parar()
      construido.current?.destroy()
      construido.current = null
      jugador.current = null
      destino.parentNode?.removeChild(destino)
    }
  }, [contenedor, iniciar, parar])

  useEffect(() => {
    if (idActual.current === youtubeId) return
    idActual.current = youtubeId
    if (jugador.current) {
      idCargado.current = youtubeId
      jugador.current.loadVideoById(youtubeId)
    }
  }, [youtubeId])

  const saltarA = useCallback((s: number) => {
    setSegundos(s)
    if (!jugador.current) {
      saltoPendiente.current = s
      return
    }
    jugador.current.seekTo(s, true)
    jugador.current.playVideo()
  }, [])

  return { estado, segundos, saltarA }
}
