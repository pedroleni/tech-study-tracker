import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface Opciones {
  host: string
  videoId: string
  playerVars: Record<string, number>
  events: {
    onReady: () => void
    onStateChange: (e: { data: number }) => void
    onError: () => void
  }
}

let opciones: Opciones
let jugador: {
  seekTo: ReturnType<typeof vi.fn>
  playVideo: ReturnType<typeof vi.fn>
  getCurrentTime: ReturnType<typeof vi.fn>
  loadVideoById: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
}
let Player: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  document.head.replaceChildren()
  jugador = {
    seekTo: vi.fn(),
    playVideo: vi.fn(),
    getCurrentTime: vi.fn(() => 42),
    loadVideoById: vi.fn(),
    destroy: vi.fn(),
  }
  Player = vi.fn(function (this: unknown, _el: HTMLElement, o: Opciones) {
    opciones = o
    return jugador
  })
  window.YT = { Player } as unknown as typeof window.YT
  delete window.onYouTubeIframeAPIReady
})

afterEach(() => {
  vi.useRealTimers()
  delete window.YT
  delete window.onYouTubeIframeAPIReady
})

describe('cargarApiYoutube', () => {
  it('inserta un solo script y resuelve con el callback, respetando el previo', async () => {
    delete window.YT
    const previo = vi.fn()
    window.onYouTubeIframeAPIReady = previo
    const { cargarApiYoutube } = await import('./api')
    const a = cargarApiYoutube()
    const b = cargarApiYoutube()
    expect(
      document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]'),
    ).toHaveLength(1)
    let resuelta = false
    void Promise.all([a, b]).then(() => (resuelta = true))
    await Promise.resolve()
    expect(resuelta).toBe(false)
    window.YT = { Player } as unknown as typeof window.YT
    window.onYouTubeIframeAPIReady?.()
    await a
    await b
    expect(previo).toHaveBeenCalledTimes(1)
  })

  it('rechaza si el script no carga y permite reintentar', async () => {
    delete window.YT
    const { cargarApiYoutube } = await import('./api')
    const a = cargarApiYoutube()
    const script = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]',
    ) as HTMLScriptElement
    script.onerror?.(new Event('error'))
    await expect(a).rejects.toBeDefined()
    expect(document.querySelector('script')).toBeNull()
    void cargarApiYoutube().catch(() => {})
    expect(
      document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]'),
    ).toHaveLength(1)
  })

  it('resuelve al instante si YT.Player ya existe', async () => {
    const { cargarApiYoutube } = await import('./api')
    await cargarApiYoutube()
    expect(document.querySelector('script')).toBeNull()
  })
})

async function montar(id = 'abc') {
  const { useReproductorYoutube } = await import('./useReproductorYoutube')
  const contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
  const ref = { current: contenedor }
  const hook = renderHook(({ id }) => useReproductorYoutube(ref, id), {
    initialProps: { id },
  })
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
  return hook
}

describe('useReproductorYoutube', () => {
  it('crea el reproductor sin cookies', async () => {
    await montar('abc')
    expect(Player).toHaveBeenCalledTimes(1)
    expect(opciones.host).toBe('https://www.youtube-nocookie.com')
    expect(opciones.videoId).toBe('abc')
    expect(opciones.playerVars).toEqual({ rel: 0, playsinline: 1 })
  })

  it('pasa a listo tras onReady y arranca cargando', async () => {
    const { result } = await montar()
    expect(result.current.estado).toBe('cargando')
    act(() => opciones.events.onReady())
    expect(result.current.estado).toBe('listo')
  })

  it('actualiza segundos cada segundo al reproducir y para al pausar', async () => {
    const { result } = await montar()
    act(() => opciones.events.onReady())
    act(() => opciones.events.onStateChange({ data: 1 }))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(result.current.segundos).toBe(42)
    act(() => opciones.events.onStateChange({ data: 2 }))
    jugador.getCurrentTime.mockClear()
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(jugador.getCurrentTime).not.toHaveBeenCalled()
  })

  it('onError deja el estado en error', async () => {
    const { result } = await montar()
    act(() => opciones.events.onError())
    expect(result.current.estado).toBe('error')
  })

  it('saltarA busca y reproduce', async () => {
    const { result } = await montar()
    act(() => opciones.events.onReady())
    act(() => result.current.saltarA(192))
    expect(jugador.seekTo).toHaveBeenCalledWith(192, true)
    expect(jugador.playVideo).toHaveBeenCalled()
  })

  it('saltarA actualiza segundos al momento, sin esperar al cronómetro', async () => {
    const { result } = await montar()
    act(() => opciones.events.onReady())
    act(() => result.current.saltarA(44))
    expect(result.current.segundos).toBe(44)
  })

  it('al cambiar de estado (pausa o búsqueda) lee el tiempo actual una vez', async () => {
    const { result } = await montar()
    act(() => opciones.events.onReady())
    jugador.getCurrentTime.mockReturnValue(77)
    act(() => opciones.events.onStateChange({ data: 2 }))
    expect(result.current.segundos).toBe(77)
  })

  it('carga otro vídeo al cambiar youtubeId y destruye al desmontar', async () => {
    const { rerender, unmount } = await montar('abc')
    act(() => opciones.events.onReady())
    rerender({ id: 'xyz' })
    expect(jugador.loadVideoById).toHaveBeenCalledWith('xyz')
    expect(Player).toHaveBeenCalledTimes(1)
    unmount()
    expect(jugador.destroy).toHaveBeenCalled()
  })

  it('no lanza si se salta o cambia de vídeo antes de onReady, y lo aplica al estar listo', async () => {
    const { result, rerender } = await montar('abc')
    expect(() => {
      act(() => result.current.saltarA(10))
      rerender({ id: 'xyz' })
    }).not.toThrow()
    expect(jugador.seekTo).not.toHaveBeenCalled()
    expect(jugador.loadVideoById).not.toHaveBeenCalled()
    act(() => opciones.events.onReady())
    expect(jugador.loadVideoById).toHaveBeenCalledWith('xyz')
  })

  it('al cambiar de vídeo tras un error vuelve a no-error y reinicia segundos', async () => {
    const { result, rerender } = await montar('abc')
    act(() => opciones.events.onReady())
    act(() => opciones.events.onStateChange({ data: 1 }))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(result.current.segundos).toBe(42)
    act(() => opciones.events.onError())
    expect(result.current.estado).toBe('error')
    rerender({ id: 'xyz' })
    expect(result.current.estado).not.toBe('error')
    expect(result.current.segundos).toBe(0)
    act(() => opciones.events.onStateChange({ data: 3 }))
    expect(result.current.estado).toBe('listo')
  })
})
