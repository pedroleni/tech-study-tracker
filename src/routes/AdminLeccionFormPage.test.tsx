import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Leccion } from '@/types'

const crear = vi.fn()
const actualizar = vi.fn()
let leccion: Leccion | null = null

vi.mock('@/lib/hooks/useTechnologies', () => ({
  useTechnology: () => ({
    data: { id: 'technology-1', name: 'React' },
    isLoading: false,
    isError: false,
  }),
}))
vi.mock('@/lib/hooks/useLeccion', () => ({
  useLeccion: () => ({ data: leccion, isLoading: false, isError: false }),
}))
vi.mock('@/lib/hooks/useLecciones', () => ({
  useCreateLeccion: () => ({ mutateAsync: crear, isPending: false }),
  useUpdateLeccion: () => ({ mutateAsync: actualizar, isPending: false }),
  useDeleteLeccion: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

import { AdminLeccionFormPage } from './AdminLeccionFormPage'

const VIDEO = { youtubeId: 'IX6-BnBUtJA', titulo: 'Intro', capitulos: [{ segundos: 0, titulo: 'Inicio' }] }

function pintar(ruta: string) {
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/admin/tecnologias/:id/lecciones/nueva" element={<AdminLeccionFormPage />} />
        <Route
          path="/admin/tecnologias/:id/lecciones/:leccionId/editar"
          element={<AdminLeccionFormPage />}
        />
        <Route path="*" element={<p>Otra página</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  crear.mockResolvedValue({ id: 'leccion-nueva' })
  actualizar.mockResolvedValue({})
})

describe('AdminLeccionFormPage y los vídeos', () => {
  it('al crear pasa los vídeos del formulario a la mutación', async () => {
    leccion = null
    pintar('/admin/tecnologias/technology-1/lecciones/nueva')
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Arrays' } })
    fireEvent.click(screen.getByRole('button', { name: 'Añadir vídeo' }))
    fireEvent.change(screen.getByLabelText('Enlace del vídeo 1'), {
      target: { value: 'https://youtu.be/IX6-BnBUtJA' },
    })
    fireEvent.change(screen.getByLabelText('Capítulos del vídeo 1'), {
      target: { value: '0:00 Inicio' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await waitFor(() => expect(crear).toHaveBeenCalledTimes(1))
    expect(crear.mock.calls[0][0].videos).toEqual([
      { youtubeId: 'IX6-BnBUtJA', capitulos: [{ segundos: 0, titulo: 'Inicio' }] },
    ])
  })

  it('al editar pasa los vídeos en el patch de la actualización', async () => {
    leccion = {
      id: 'leccion-1',
      technologyId: 'technology-1',
      slug: 'arrays',
      modulo: null,
      titulo: 'Arrays',
      resumen: '',
      contenido: '',
      orden: 10,
      status: 'borrador',
      esProyecto: false,
      videos: [VIDEO],
      createdAt: '2026-09-06T00:00:00.000Z',
      updatedAt: '2026-09-06T00:00:00.000Z',
    }
    pintar('/admin/tecnologias/technology-1/lecciones/leccion-1/editar')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1))
    expect(actualizar.mock.calls[0][0].patch.videos).toEqual([VIDEO])
  })
})
