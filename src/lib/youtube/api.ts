// Tipos mínimos propios de la IFrame API de YouTube (sin @types/youtube).
export interface ReproductorYT {
  seekTo(s: number, permitirBuscar: boolean): void
  playVideo(): void
  getCurrentTime(): number
  loadVideoById(id: string): void
  destroy(): void
}

export interface OpcionesReproductorYT {
  host: string
  videoId: string
  playerVars: Record<string, number>
  events: {
    onReady?: () => void
    onStateChange?: (e: { data: number }) => void
    onError?: () => void
  }
}

declare global {
  interface Window {
    YT?: {
      Player: new (el: HTMLElement, opciones: OpcionesReproductorYT) => ReproductorYT
    }
    onYouTubeIframeAPIReady?: () => void
  }
}

const URL_API = 'https://www.youtube.com/iframe_api'

let promesa: Promise<void> | null = null

/** Carga la IFrame API una sola vez, bajo demanda. */
export function cargarApiYoutube(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (promesa) return promesa
  promesa = new Promise<void>((resolve, reject) => {
    const previo = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previo?.()
      resolve()
    }
    const script = document.createElement('script')
    script.src = URL_API
    script.async = true
    script.onerror = () => {
      // Bloqueador, red caída o CSP: se limpia la caché para poder reintentar.
      promesa = null
      window.onYouTubeIframeAPIReady = previo
      script.remove()
      reject(new Error('No se pudo cargar la API de YouTube'))
    }
    document.head.appendChild(script)
  })
  return promesa
}
