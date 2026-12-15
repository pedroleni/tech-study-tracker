import {
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { CamposLeccionForm, ResumenLeccionForm } from '@/components/leccion/CamposLeccionForm'
import { EditorContenidoLeccion } from '@/components/leccion/EditorContenidoLeccion'
import { leccionSchema, type LeccionFields } from '@/components/leccion/leccionFormSchema'
import { useImagenesLeccionForm } from '@/components/leccion/useImagenesLeccionForm'
import { Button } from '@/components/ui/button'
import { extraerImagenesDeLaboratorio } from '@/lib/utils/extraerImagenesDeLaboratorio'
import { VideosLeccionForm } from '@/components/leccion/VideosLeccionForm'
import { extraerYoutubeId, formatearCapitulos, parsearCapitulos } from '@/lib/videos'
import type { Leccion, VideoLeccion } from '@/types'

export interface LeccionFormValues {
  slug: string
  modulo: string | null
  titulo: string
  resumen: string
  contenido: string
  orden: number
  status: Leccion['status']
  esProyecto: boolean
  videos: VideoLeccion[]
}

function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function defaults(leccion?: Leccion): LeccionFields {
  return leccion
    ? {
        modulo: leccion.modulo ?? '',
        titulo: leccion.titulo,
        resumen: leccion.resumen,
        contenido: leccion.contenido,
        orden: leccion.orden,
        status: leccion.status,
        esProyecto: leccion.esProyecto,
        videos: leccion.videos.map((v) => ({
          enlace: `https://youtu.be/${v.youtubeId}`,
          titulo: v.titulo ?? '',
          capitulos: formatearCapitulos(v.capitulos),
        })),
      }
    : {
        modulo: '',
        titulo: '',
        resumen: '',
        contenido: '',
        orden: 10,
        status: 'borrador',
        esProyecto: false,
        videos: [],
      }
}

type ResultadoVideos =
  | { ok: true; videos: VideoLeccion[] }
  | { ok: false; campo: `videos.${number}.${'enlace' | 'capitulos'}`; mensaje: string }

function convertirVideos(filas: LeccionFields['videos']): ResultadoVideos {
  const videos: VideoLeccion[] = []
  for (const [i, fila] of filas.entries()) {
    const youtubeId = extraerYoutubeId(fila.enlace)
    if (!youtubeId) {
      return { ok: false, campo: `videos.${i}.enlace`, mensaje: 'No reconozco este enlace de YouTube.' }
    }
    const capitulos = parsearCapitulos(fila.capitulos)
    if (fila.capitulos.trim() && capitulos.length === 0) {
      return {
        ok: false,
        campo: `videos.${i}.capitulos`,
        mensaje: 'No encuentro capítulos con el formato 0:00 Título.',
      }
    }
    const titulo = fila.titulo.trim()
    videos.push({ youtubeId, ...(titulo && { titulo }), capitulos })
  }
  return { ok: true, videos }
}

function textoBotonSubmit(pending: boolean, editing: boolean) {
  if (pending) return 'Guardando…'
  if (editing) return 'Guardar cambios'
  return 'Crear borrador'
}

export function LeccionForm({
  leccion,
  pending,
  onSubmit,
}: {
  leccion?: Leccion
  pending: boolean
  onSubmit: (values: LeccionFormValues) => Promise<void>
}) {
  const { register, handleSubmit, setError, reset, control, formState, getValues, setValue } =
    useForm<LeccionFields>({ defaultValues: defaults(leccion) })
  const gestionImagenes = useImagenesLeccionForm({ leccion, getValues, setValue })

  const { ref: contenidoRef, ...contenidoRegister } = register('contenido')
  const [submitError, setSubmitError] = useState('')
  const title = useWatch({ control, name: 'titulo' })
  const contenidoActual = useWatch({ control, name: 'contenido' })
  const slug = useMemo(() => leccion?.slug ?? slugify(title), [leccion?.slug, title])
  const imagenes = useMemo(
    () => extraerImagenesDeLaboratorio(contenidoActual ?? ''),
    [contenidoActual],
  )

  useEffect(() => {
    reset(defaults(leccion))
  }, [leccion, reset])

  useEffect(() => {
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      if (!formState.isDirty) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [formState.isDirty])

  async function submit(values: LeccionFields) {
    const result = leccionSchema.safeParse(values)
    if (!result.success) {
      const issue = result.error.issues[0]
      const path = issue?.path[0] as keyof LeccionFields | undefined
      if (path) setError(path, { message: issue.message }, { shouldFocus: true })
      setSubmitError(issue?.message ?? 'Revisa los campos marcados.')
      return
    }
    if (!slug) {
      setError(
        'titulo',
        { message: 'El título debe generar un slug válido.' },
        { shouldFocus: true },
      )
      setSubmitError('Usa al menos una letra o un número en el título.')
      return
    }

    const videos = convertirVideos(result.data.videos)
    if (!videos.ok) {
      setError(videos.campo, { message: videos.mensaje }, { shouldFocus: true })
      setSubmitError(videos.mensaje)
      return
    }

    setSubmitError('')
    try {
      await onSubmit({
        ...result.data,
        videos: videos.videos,
        slug,
        modulo: result.data.modulo.trim() || null,
      })
      reset(result.data)
    } catch {
      setSubmitError('No se pudo guardar la lección. Revisa los campos e inténtalo de nuevo.')
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(submit)(event)} className="space-y-8">
      <CamposLeccionForm
        leccion={leccion}
        slug={slug}
        register={register}
        errors={formState.errors}
      />

      <ResumenLeccionForm register={register} errors={formState.errors} />

      <EditorContenidoLeccion
        contenidoRegister={contenidoRegister}
        contenidoRef={contenidoRef}
        errors={formState.errors}
        imagenes={imagenes}
        gestionImagenes={gestionImagenes}
      />

      <VideosLeccionForm control={control} register={register} errors={formState.errors} />

      <p aria-live="polite" className="text-sm text-destructive">
        {submitError}
      </p>
      <Button type="submit" size="lg" disabled={pending}>
        {textoBotonSubmit(pending, Boolean(leccion))}
      </Button>
    </form>
  )
}
