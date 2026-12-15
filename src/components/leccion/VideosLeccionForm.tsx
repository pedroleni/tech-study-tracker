import { useFieldArray } from 'react-hook-form'
import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form'

import type { LeccionFields } from '@/components/leccion/leccionFormSchema'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MAX_VIDEOS } from '@/lib/videos'


export function VideosLeccionForm({
  control,
  register,
  errors,
}: {
  control: Control<LeccionFields>
  register: UseFormRegister<LeccionFields>
  errors: FieldErrors<LeccionFields>
}) {
  const { fields, append, remove } = useFieldArray({ control, name: 'videos' })

  return (
    <fieldset className="space-y-4">
      <legend className="text-base font-semibold">Vídeos de YouTube</legend>
      <p className="text-sm text-muted-foreground">
        Hasta {MAX_VIDEOS} vídeos. En «Capítulos» puedes pegar la descripción completa de YouTube:
        solo se guardan las líneas con el formato 0:00 Título.
      </p>

      {fields.map((field, i) => {
        const n = i + 1
        const errorEnlace = errors.videos?.[i]?.enlace?.message
        const errorCapitulos = errors.videos?.[i]?.capitulos?.message
        return (
          <div key={field.id} className="space-y-3 rounded-lg border p-4">
            <div className="space-y-2">
              <Label htmlFor={`video-enlace-${field.id}`}>{`Enlace del vídeo ${n}`}</Label>
              <Input
                id={`video-enlace-${field.id}`}
                autoComplete="off"
                aria-invalid={Boolean(errorEnlace)}
                aria-describedby={`video-enlace-error-${field.id}`}
                {...register(`videos.${i}.enlace`)}
              />
              <p id={`video-enlace-error-${field.id}`} className="text-sm text-destructive">
                {errorEnlace}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`video-titulo-${field.id}`}>{`Título del vídeo ${n}`}</Label>
              <Input
                id={`video-titulo-${field.id}`}
                autoComplete="off"
                {...register(`videos.${i}.titulo`)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`video-capitulos-${field.id}`}>{`Capítulos del vídeo ${n}`}</Label>
              <textarea
                id={`video-capitulos-${field.id}`}
                rows={6}
                aria-invalid={Boolean(errorCapitulos)}
                aria-describedby={`video-capitulos-error-${field.id}`}
                className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
                {...register(`videos.${i}.capitulos`)}
              />
              <p id={`video-capitulos-error-${field.id}`} className="text-sm text-destructive">
                {errorCapitulos}
              </p>
            </div>
            <Button type="button" variant="outline" onClick={() => remove(i)}>
              {`Quitar vídeo ${n}`}
            </Button>
          </div>
        )
      })}

      <Button
        type="button"
        variant="outline"
        disabled={fields.length >= MAX_VIDEOS}
        onClick={() => append({ enlace: '', titulo: '', capitulos: '' })}
      >
        Añadir vídeo
      </Button>
    </fieldset>
  )
}
