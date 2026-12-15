import { supabase } from '@/lib/supabaseClient'
import type { Leccion, LeccionResumen, Proyecto } from '@/types'

import { mapLeccion, mapLeccionResumen, mapProyecto } from './mappers'
import type {
  LeccionPatch,
  LeccionResumenRow,
  NewLeccionInput,
  ProyectoRow,
} from './mappers'

export const LECCION_RESUMEN_COLUMNS =
  'id, technology_id, slug, modulo, titulo, resumen, orden, status, es_proyecto, created_at, updated_at'

export type LeccionLookup =
  | { id: string; technologyId?: never; slug?: never }
  | { id?: never; technologyId: string; slug: string }

function toNewLeccionPayload(input: NewLeccionInput) {
  return {
    technology_id: input.technologyId,
    slug: input.slug,
    modulo: input.modulo,
    titulo: input.titulo,
    resumen: input.resumen,
    contenido: input.contenido,
    orden: input.orden,
    es_proyecto: input.esProyecto,
    videos: input.videos,
  }
}

function toLeccionPatch(patch: LeccionPatch) {
  return {
    ...(patch.slug !== undefined && { slug: patch.slug }),
    ...(patch.modulo !== undefined && { modulo: patch.modulo }),
    ...(patch.titulo !== undefined && { titulo: patch.titulo }),
    ...(patch.resumen !== undefined && { resumen: patch.resumen }),
    ...(patch.contenido !== undefined && { contenido: patch.contenido }),
    ...(patch.orden !== undefined && { orden: patch.orden }),
    ...(patch.status !== undefined && { status: patch.status }),
    ...(patch.esProyecto !== undefined && { es_proyecto: patch.esProyecto }),
    ...(patch.videos !== undefined && { videos: patch.videos }),
  }
}

export async function listProyectos(): Promise<Proyecto[]> {
  const { data, error } = await supabase
    .from('lecciones')
    .select(
      `${LECCION_RESUMEN_COLUMNS}, technology:technologies!inner(id, name, icon, status)`,
    )
    .eq('es_proyecto', true)
    .order('orden', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  // Sin tipos Database generados, Supabase infiere el join muchos-a-uno como array.
  // PostgREST devuelve aquí una sola tecnología por la FK de technology_id.
  return (data as unknown as ProyectoRow[]).map(mapProyecto)
}

export async function listLecciones(technologyId: string): Promise<LeccionResumen[]> {
  const { data, error } = await supabase
    .from('lecciones')
    .select(LECCION_RESUMEN_COLUMNS)
    .eq('technology_id', technologyId)
    .order('orden', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data as LeccionResumenRow[]).map(mapLeccionResumen)
}

export async function getLeccion(lookup: LeccionLookup): Promise<Leccion | null> {
  const query = supabase.from('lecciones').select()
  const { data, error } =
    'id' in lookup && lookup.id
      ? await query.eq('id', lookup.id).maybeSingle()
      : await query
          .eq('technology_id', lookup.technologyId)
          .eq('slug', lookup.slug)
          .maybeSingle()
  if (error) throw error
  return data ? mapLeccion(data) : null
}

export async function createLeccion(input: NewLeccionInput): Promise<Leccion> {
  const { data, error } = await supabase
    .from('lecciones')
    .insert(toNewLeccionPayload(input))
    .select()
    .single()
  if (error) throw error
  return mapLeccion(data)
}

export async function updateLeccion(
  id: string,
  patch: LeccionPatch,
): Promise<Leccion> {
  const { data, error } = await supabase
    .from('lecciones')
    .update(toLeccionPatch(patch))
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return mapLeccion(data)
}

export async function deleteLeccion(id: string): Promise<Leccion> {
  const { data, error } = await supabase
    .from('lecciones')
    .delete()
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return mapLeccion(data)
}
