import { beforeEach, describe, expect, it, vi } from 'vitest'

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }))

vi.mock('@/lib/supabaseClient', () => ({
  supabase: supabaseMock,
}))

import type { NewLeccionInput } from './mappers'
import {
  createLeccion,
  getLeccion,
  LECCION_RESUMEN_COLUMNS,
  listLecciones,
  listProyectos,
  updateLeccion,
} from './lecciones'

const leccionRow = {
  id: 'leccion-1',
  technology_id: 'technology-1',
  slug: 'fundamentos',
  modulo: 'Introducción',
  titulo: 'Fundamentos',
  resumen: 'La base de HTML.',
  contenido: '# Fundamentos',
  orden: 10,
  status: 'borrador' as const,
  es_proyecto: false,
  videos: [],
  created_at: '2026-08-14T08:00:00.000Z',
  updated_at: '2026-08-14T08:00:00.000Z',
}

const leccion = {
  id: 'leccion-1',
  technologyId: 'technology-1',
  slug: 'fundamentos',
  modulo: 'Introducción',
  titulo: 'Fundamentos',
  resumen: 'La base de HTML.',
  contenido: '# Fundamentos',
  orden: 10,
  status: 'borrador' as const,
  esProyecto: false,
  videos: [],
  createdAt: '2026-08-14T08:00:00.000Z',
  updatedAt: '2026-08-14T08:00:00.000Z',
}

const leccionResumen = {
  id: 'leccion-1',
  technologyId: 'technology-1',
  slug: 'fundamentos',
  modulo: 'Introducción',
  titulo: 'Fundamentos',
  resumen: 'La base de HTML.',
  orden: 10,
  status: 'borrador' as const,
  esProyecto: false,
  createdAt: '2026-08-14T08:00:00.000Z',
  updatedAt: '2026-08-14T08:00:00.000Z',
}

const newLeccion: NewLeccionInput = {
  technologyId: 'technology-1',
  slug: 'fundamentos',
  modulo: 'Introducción',
  titulo: 'Fundamentos',
  resumen: 'La base de HTML.',
  contenido: '# Fundamentos',
  orden: 10,
  esProyecto: false,
  videos: [],
}

describe('lesson queries', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists one technology lessons ordered by order and creation time', async () => {
    const secondOrder = vi.fn().mockResolvedValue({ data: [leccionRow], error: null })
    const firstOrder = vi.fn().mockReturnValue({ order: secondOrder })
    const eq = vi.fn().mockReturnValue({ order: firstOrder })
    const select = vi.fn().mockReturnValue({ eq })
    supabaseMock.from.mockReturnValue({ select })

    const result = await listLecciones('technology-1')

    expect(result).toEqual([leccionResumen])
    expect(result[0]).not.toHaveProperty('contenido')
    expect(supabaseMock.from).toHaveBeenCalledWith('lecciones')
    expect(select).toHaveBeenCalledWith(LECCION_RESUMEN_COLUMNS)
    expect(LECCION_RESUMEN_COLUMNS).not.toContain('contenido')
    expect(LECCION_RESUMEN_COLUMNS).toEqual(
      expect.stringContaining('titulo'),
    )
    for (const column of ['resumen', 'modulo', 'orden', 'slug']) {
      expect(LECCION_RESUMEN_COLUMNS).toContain(column)
    }
    expect(eq).toHaveBeenCalledWith('technology_id', 'technology-1')
    expect(firstOrder).toHaveBeenCalledWith('orden', { ascending: true })
    expect(secondOrder).toHaveBeenCalledWith('created_at', { ascending: true })
  })

  it('gets a public lesson by its technology and slug', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: leccionRow, error: null })
    const slugEq = vi.fn().mockReturnValue({ maybeSingle })
    const technologyEq = vi.fn().mockReturnValue({ eq: slugEq })
    const select = vi.fn().mockReturnValue({ eq: technologyEq })
    supabaseMock.from.mockReturnValue({ select })

    await expect(
      getLeccion({ technologyId: 'technology-1', slug: 'fundamentos' }),
    ).resolves.toEqual(leccion)
    expect(select).toHaveBeenCalledWith()
    expect(technologyEq).toHaveBeenCalledWith('technology_id', 'technology-1')
    expect(slugEq).toHaveBeenCalledWith('slug', 'fundamentos')
  })

  it('gets an admin lesson by id and returns null when RLS hides it', async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({ data: leccionRow, error: null })
      .mockResolvedValueOnce({ data: null, error: null })
    const eq = vi.fn().mockReturnValue({ maybeSingle })
    supabaseMock.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) })

    await expect(getLeccion({ id: 'leccion-1' })).resolves.toEqual(leccion)
    await expect(getLeccion({ id: 'leccion-hidden' })).resolves.toBeNull()
  })

  it('creates a draft without sending status and maps the returned row', async () => {
    const single = vi.fn().mockResolvedValue({ data: leccionRow, error: null })
    const select = vi.fn().mockReturnValue({ single })
    const insert = vi.fn().mockReturnValue({ select })
    supabaseMock.from.mockReturnValue({ insert })

    await expect(createLeccion(newLeccion)).resolves.toEqual(leccion)
    expect(insert).toHaveBeenCalledWith({
      technology_id: 'technology-1',
      slug: 'fundamentos',
      modulo: 'Introducción',
      titulo: 'Fundamentos',
      resumen: 'La base de HTML.',
      contenido: '# Fundamentos',
      orden: 10,
      es_proyecto: false,
      videos: [],
    })
  })

  it('createLeccion envía videos en el payload', async () => {
    const single = vi.fn().mockResolvedValue({ data: leccionRow, error: null })
    const select = vi.fn().mockReturnValue({ single })
    const insert = vi.fn().mockReturnValue({ select })
    supabaseMock.from.mockReturnValue({ insert })
    const videos = [
      { youtubeId: 'IX6-BnBUtJA', capitulos: [{ segundos: 0, titulo: 'Introducción' }] },
    ]

    await createLeccion({ ...newLeccion, videos })

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ videos }))
  })

  it('updateLeccion solo envía videos si viene en el patch', async () => {
    const single = vi.fn().mockResolvedValue({ data: leccionRow, error: null })
    const select = vi.fn().mockReturnValue({ single })
    const eq = vi.fn().mockReturnValue({ select })
    const update = vi.fn().mockReturnValue({ eq })
    supabaseMock.from.mockReturnValue({ update })

    await updateLeccion('leccion-1', { titulo: 'x' })
    expect(update).toHaveBeenLastCalledWith({ titulo: 'x' })
    expect(update.mock.calls[0][0]).not.toHaveProperty('videos')

    await updateLeccion('leccion-1', { videos: [] })
    expect(update).toHaveBeenLastCalledWith({ videos: [] })
  })

  it('mapLeccion devuelve [] si la fila trae videos null o no es array', async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({ data: { ...leccionRow, videos: null }, error: null })
      .mockResolvedValueOnce({ data: { ...leccionRow, videos: { a: 1 } }, error: null })
    const eq = vi.fn().mockReturnValue({ maybeSingle })
    supabaseMock.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) })

    expect((await getLeccion({ id: 'leccion-1' }))?.videos).toEqual([])
    expect((await getLeccion({ id: 'leccion-1' }))?.videos).toEqual([])
  })

  it('mapLeccion descarta los vídeos mal formados en vez de pasarlos tal cual', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        ...leccionRow,
        videos: [{ youtubeId: 'IX6-BnBUtJA' }, { youtubeId: 'corto' }, 7],
      },
      error: null,
    })
    const eq = vi.fn().mockReturnValue({ maybeSingle })
    supabaseMock.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) })

    expect((await getLeccion({ id: 'leccion-1' }))?.videos).toEqual([
      { youtubeId: 'IX6-BnBUtJA', titulo: undefined, capitulos: [] },
    ])
  })

  it('updates only supplied editable fields and never reparents the lesson', async () => {
    const updatedRow = { ...leccionRow, status: 'publicado' as const, es_proyecto: true }
    const single = vi.fn().mockResolvedValue({ data: updatedRow, error: null })
    const select = vi.fn().mockReturnValue({ single })
    const eq = vi.fn().mockReturnValue({ select })
    const update = vi.fn().mockReturnValue({ eq })
    supabaseMock.from.mockReturnValue({ update })

    await expect(
      updateLeccion('leccion-1', { status: 'publicado', esProyecto: true }),
    ).resolves.toEqual({
      ...leccion,
      status: 'publicado',
      esProyecto: true,
    })
    expect(update).toHaveBeenCalledWith({ status: 'publicado', es_proyecto: true })
    expect(eq).toHaveBeenCalledWith('id', 'leccion-1')
  })

  it('lists only project lessons with their technology presentation data', async () => {
    const projectRow = {
      ...leccionRow,
      es_proyecto: true,
      technology: {
        id: 'technology-1',
        name: 'HTML',
        icon: 'html5',
        status: 'completado' as const,
      },
    }
    const secondOrder = vi.fn().mockResolvedValue({ data: [projectRow], error: null })
    const firstOrder = vi.fn().mockReturnValue({ order: secondOrder })
    const eq = vi.fn().mockReturnValue({ order: firstOrder })
    const select = vi.fn().mockReturnValue({ eq })
    supabaseMock.from.mockReturnValue({ select })

    const result = await listProyectos()

    expect(result).toEqual([
      {
        ...leccionResumen,
        esProyecto: true,
        technology: { id: 'technology-1', name: 'HTML', icon: 'html5', status: 'completado' },
      },
    ])
    expect(result[0]).not.toHaveProperty('contenido')
    const selectedColumns = `${LECCION_RESUMEN_COLUMNS}, technology:technologies!inner(id, name, icon, status)`
    expect(select).toHaveBeenCalledWith(selectedColumns)
    expect(selectedColumns).not.toContain('contenido')
    for (const column of ['titulo', 'resumen', 'modulo', 'orden', 'slug']) {
      expect(selectedColumns).toContain(column)
    }
    expect(eq).toHaveBeenCalledWith('es_proyecto', true)
  })

  it('propagates Supabase errors unchanged', async () => {
    const error = new Error('RLS rejected the request')
    supabaseMock.from.mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: null, error }),
        }),
      }),
    })

    await expect(createLeccion(newLeccion)).rejects.toBe(error)
  })
})
