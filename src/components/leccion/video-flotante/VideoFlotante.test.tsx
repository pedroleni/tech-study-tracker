import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VideoLeccion } from '@/types'

const saltarA = vi.fn()
const hook = vi.fn()
vi.mock('@/lib/youtube/useReproductorYoutube', () => ({
  useReproductorYoutube: (...args: unknown[]) => hook(...args),
}))

import { VideoFlotante } from './VideoFlotante'

const v1: VideoLeccion = {
  youtubeId: 'aaaaaaaaaaa',
  titulo: 'Intro',
  capitulos: [
    { segundos: 0, titulo: 'Inicio' },
    { segundos: 60, titulo: 'Después' },
  ],
}
const v2: VideoLeccion = { youtubeId: 'bbbbbbbbbbb', capitulos: [] }

// jsdom no trae PointerEvent: sin él se pierden clientX/clientY.
if (!window.PointerEvent) {
  class PointerEventSimulado extends MouseEvent {
    pointerId: number
    constructor(tipo: string, init: PointerEventInit = {}) {
      super(tipo, init)
      this.pointerId = init.pointerId ?? 0
    }
  }
  window.PointerEvent = PointerEventSimulado as unknown as typeof PointerEvent
}

const matchMediaOriginal = window.matchMedia
const anchoOriginal = window.innerWidth
const altoOriginal = window.innerHeight

function escritorio(valor: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: valor,
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

function pintar(extra: Partial<Parameters<typeof VideoFlotante>[0]> = {}, videos = [v1]) {
  const props = { onMinimizar: vi.fn(), onCerrar: vi.fn(), ...extra }
  render(<VideoFlotante videos={videos} tituloLeccion="Arrays" minimizado={false} {...props} />)
  return props
}

beforeEach(() => {
  localStorage.clear()
  hook.mockReturnValue({ estado: 'listo', segundos: 0, saltarA })
  window.innerWidth = 1280
  window.innerHeight = 800
})
afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  window.matchMedia = matchMediaOriginal
  window.innerWidth = anchoOriginal
  window.innerHeight = altoOriginal
  document.body.style.paddingBottom = ''
})

describe('VideoFlotante en escritorio', () => {
  beforeEach(() => escritorio(true))

  it('tiene asas de arrastre y de tamaño', () => {
    pintar()
    expect(screen.getByRole('region', { name: 'Vídeo de la lección' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mover la ventana del vídeo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cambiar el tamaño del vídeo' })).toBeInTheDocument()
  })

  it('al arrastrar bloquea los iframes y guarda la esquina al soltar', () => {
    pintar()
    const iframe = document.createElement('iframe')
    iframe.style.pointerEvents = 'auto'
    document.body.appendChild(iframe)
    const asa = screen.getByRole('button', {
      name: 'Mover la ventana del vídeo',
    })

    fireEvent.pointerDown(asa, { clientX: 900, clientY: 700, pointerId: 1 })
    expect(iframe.style.pointerEvents).toBe('none')
    fireEvent.pointerMove(asa, { clientX: 100, clientY: 50, pointerId: 1 })
    fireEvent.pointerUp(asa, { clientX: 100, clientY: 50, pointerId: 1 })

    expect(iframe.style.pointerEvents).toBe('auto')
    expect(JSON.parse(localStorage.getItem('tst:video-flotante')!)).toEqual({
      esquina: 'arriba-izquierda',
      ancho: 360,
    })
    iframe.remove()
  })

  it('recalcula la posición y limita el ancho al estrechar la pantalla', () => {
    localStorage.setItem(
      'tst:video-flotante',
      JSON.stringify({ esquina: 'abajo-derecha', ancho: 640 }),
    )
    pintar()
    const region = screen.getByRole('region', { name: 'Vídeo de la lección' })
    expect(region.style.width).toBe('640px')
    act(() => {
      window.innerWidth = 500
      window.dispatchEvent(new Event('resize'))
    })
    expect(region.style.width).toBe('468px')
    // x = 500 - 468 - 16 = 16; y = 800 - 16 - alto (16:9 + barra + fila).
    expect(region.style.transform).toBe(`translate(16px, ${800 - 16 - (263 + 36 + 36)}px)`)
  })

  it('minimizar avisa con true', async () => {
    const props = pintar()
    await userEvent.click(screen.getByRole('button', { name: 'Minimizar vídeo' }))
    expect(props.onMinimizar).toHaveBeenCalledWith(true)
  })

  it('cerrar llama a onCerrar', async () => {
    const props = pintar()
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar vídeo' }))
    expect(props.onCerrar).toHaveBeenCalled()
  })

  it('con varias partes sale el selector y cambia el id', async () => {
    pintar({}, [v1, v2])
    expect(screen.getByRole('button', { name: 'Intro' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Parte 2' }))
    expect(hook).toHaveBeenLastCalledWith(expect.anything(), 'bbbbbbbbbbb')
  })

  it('el alto estimado incluye el selector de partes al calcular la posición', () => {
    pintar({}, [v1, v2])
    const region = screen.getByRole('region', { name: 'Vídeo de la lección' })
    // 360 de ancho: vídeo 203 + barra 36 + selector 29 (v1 tiene fila de capítulos: +36).
    const y = 800 - 16 - (203 + 36 + 29 + 36)
    expect(region.style.transform).toBe(`translate(${1280 - 360 - 16}px, ${y}px)`)
  })

  it('usa el alto medido del contenedor cuando hay ResizeObserver', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(360)
    pintar({}, [v1, v2])
    const region = screen.getByRole('region', { name: 'Vídeo de la lección' })
    // marco medido = 400 - 203 = 197.
    expect(region.style.transform).toBe(`translate(${1280 - 360 - 16}px, ${800 - 16 - 400}px)`)
    vi.restoreAllMocks()
  })

  it('la lista de capítulos desplegada hacia arriba no altera la posición de la ventana', async () => {
    pintar()
    const region = screen.getByRole('region', { name: 'Vídeo de la lección' })
    const antes = region.style.transform
    await userEvent.click(screen.getByRole('button', { name: /1\/2/ }))
    const lista = screen.getByRole('list')
    expect(lista).toHaveClass('absolute', 'bottom-full')
    expect(lista).not.toHaveClass('top-full')
    expect(region.style.transform).toBe(antes)
  })

  it('con un solo vídeo no hay selector', () => {
    pintar()
    expect(screen.queryByRole('button', { name: 'Parte 2' })).not.toBeInTheDocument()
  })

  it('con error muestra el mensaje y el enlace a YouTube', () => {
    hook.mockReturnValue({ estado: 'error', segundos: 0, saltarA })
    pintar()
    expect(screen.getByText('Este vídeo no se puede ver aquí.')).toBeInTheDocument()
    const enlace = screen.getByRole('link', { name: 'Abrir en YouTube' })
    expect(enlace).toHaveAttribute('href', 'https://www.youtube.com/watch?v=aaaaaaaaaaa')
    expect(enlace).toHaveAttribute('rel', 'noopener noreferrer')
    expect(enlace).toHaveAttribute('target', '_blank')
  })
})

describe('VideoFlotante minimizado', () => {
  it('oculta el reproductor sin desmontarlo', () => {
    escritorio(true)
    render(
      <VideoFlotante
        videos={[v1]}
        tituloLeccion="Arrays"
        minimizado
        onMinimizar={vi.fn()}
        onCerrar={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: 'Restaurar vídeo' })).toBeInTheDocument()
    const destino = hook.mock.calls[0][0].current as HTMLElement
    expect(destino.isConnected).toBe(true)
    expect(destino.closest('[hidden]')).not.toBeNull()
  })
})

describe('VideoFlotante en móvil', () => {
  beforeEach(() => escritorio(false))

  it('es una barra fija sin asas y reserva espacio abajo mientras está montada', () => {
    const { unmount } = render(
      <VideoFlotante
        videos={[v1]}
        tituloLeccion="Arrays"
        minimizado={false}
        onMinimizar={vi.fn()}
        onCerrar={vi.fn()}
      />,
    )
    expect(
      screen.queryByRole('button', { name: 'Mover la ventana del vídeo' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Cambiar el tamaño del vídeo' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Vídeo de la lección' })).toHaveClass(
      'fixed',
      'bottom-0',
    )
    expect(document.body.style.paddingBottom).not.toBe('')
    unmount()
    expect(document.body.style.paddingBottom).toBe('')
  })
})
