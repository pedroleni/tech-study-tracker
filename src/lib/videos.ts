import type { CapituloVideo, VideoLeccion } from '@/types'

/** Máximo de vídeos por lección: el mismo límite que el `check` de la columna `videos`. */
export const MAX_VIDEOS = 4
const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/
const LINEA_CAPITULO = /^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.+?)\s*$/

/** Saca los capítulos («0:00 Título») de un texto, p. ej. la descripción de YouTube. */
export function parsearCapitulos(texto: string): CapituloVideo[] {
  const vistos = new Set<number>()
  const capitulos: CapituloVideo[] = []
  for (const linea of texto.split(/\r?\n/)) {
    const m = LINEA_CAPITULO.exec(linea)
    if (!m) continue
    const horas = m[1] === undefined ? undefined : Number(m[1])
    const minutos = Number(m[2])
    const segundos = Number(m[3])
    if (segundos >= 60) continue
    if (horas !== undefined && minutos >= 60) continue
    const total = (horas ?? 0) * 3600 + minutos * 60 + segundos
    if (vistos.has(total)) continue
    vistos.add(total)
    capitulos.push({ segundos: total, titulo: m[4].trim() })
  }
  return capitulos.sort((a, b) => a.segundos - b.segundos)
}

export function formatearTiempo(segundos: number): string {
  const total = Math.max(0, Math.floor(segundos))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

export function formatearCapitulos(capitulos: CapituloVideo[]): string {
  return capitulos.map((c) => `${formatearTiempo(c.segundos)} ${c.titulo}`).join('\n')
}

/** Acepta una URL de YouTube (watch, youtu.be, shorts, embed, live) o el id suelto. */
export function extraerYoutubeId(entrada: string): string | null {
  const texto = entrada.trim()
  if (ID_YOUTUBE.test(texto)) return texto
  let url: URL
  try {
    url = new URL(texto)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  const host = url.hostname.replace(/^www\.|^m\./, '')
  let candidato: string | null = null
  if (host === 'youtu.be') {
    candidato = url.pathname.split('/')[1] ?? null
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const partes = url.pathname.split('/')
    if (url.pathname === '/watch') candidato = url.searchParams.get('v')
    else if (['shorts', 'embed', 'live'].includes(partes[1])) candidato = partes[2] ?? null
  }
  return candidato !== null && ID_YOUTUBE.test(candidato) ? candidato : null
}

/** Índice del capítulo en curso; antes del primero cuenta como el primero; -1 sin capítulos. */
export function capituloActual(capitulos: CapituloVideo[], segundos: number): number {
  if (capitulos.length === 0) return -1
  let actual = 0
  for (let i = 0; i < capitulos.length; i++) {
    if (capitulos[i].segundos <= segundos) actual = i
    else break
  }
  return actual
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

function capituloValido(c: unknown): CapituloVideo | null {
  if (!esObjeto(c)) return null
  const { segundos, titulo } = c
  if (typeof segundos !== 'number' || !Number.isFinite(segundos) || segundos < 0) return null
  if (typeof titulo !== 'string') return null
  return { segundos, titulo }
}

function videoValido(item: unknown): VideoLeccion | null {
  if (!esObjeto(item)) return null
  const { youtubeId, titulo, capitulos } = item
  if (typeof youtubeId !== 'string' || !ID_YOUTUBE.test(youtubeId)) return null
  const lista = Array.isArray(capitulos) ? capitulos : []
  const tituloLimpio = typeof titulo === 'string' ? titulo.trim() : ''
  return {
    youtubeId,
    titulo: tituloLimpio || undefined,
    capitulos: lista.map(capituloValido).filter((c): c is CapituloVideo => c !== null),
  }
}

/** Valida lo que llega de la base de datos (jsonb): nunca lanza y devuelve como mucho 4 vídeos. */
export function videosValidos(valor: unknown): VideoLeccion[] {
  if (!Array.isArray(valor)) return []
  return valor
    .map(videoValido)
    .filter((v): v is VideoLeccion => v !== null)
    .slice(0, MAX_VIDEOS)
}
