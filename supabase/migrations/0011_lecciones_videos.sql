begin;

-- Vídeo flotante en las lecciones (specs/features/video-flotante.md): cada
-- lección puede llevar hasta 4 vídeos de YouTube con sus capítulos, guardados
-- como jsonb: [{ "youtubeId", "titulo"?, "capitulos": [{ "segundos", "titulo" }] }].
-- Cero políticas RLS nuevas — lecciones_select_public/insert_admin/
-- update_admin/delete_admin (0004) ya gobiernan esta fila igual que cualquier
-- otra columna suya. El check solo acota la forma (array, máximo 4); el
-- detalle de cada vídeo lo valida la aplicación al guardar.
alter table public.lecciones
  add column videos jsonb not null default '[]'::jsonb
  check (jsonb_typeof(videos) = 'array' and jsonb_array_length(videos) <= 4);

-- Las columnas de insert/update de lecciones están en una lista explícita
-- (0004, ampliada en 0010), no es "todas menos las gestionadas por el
-- servidor": una columna nueva que no se añada aquí queda invisible para
-- admin aunque RLS ya lo permitiera. Se re-declaran las dos listas completas
-- por simetría con 0010 y para que el resultado se lea de un vistazo: en
-- Postgres `GRANT` sobre columnas suma permisos (no sustituye la lista
-- anterior) y solo `REVOKE` los quita; el revoke previo deja el mismo
-- resultado neto, que es añadir `videos`.
revoke insert (technology_id, slug, modulo, titulo, resumen, contenido, orden, es_proyecto),
  update (slug, modulo, titulo, resumen, contenido, orden, status, es_proyecto)
  on table public.lecciones from authenticated;
grant insert (technology_id, slug, modulo, titulo, resumen, contenido, orden, es_proyecto, videos),
  update (slug, modulo, titulo, resumen, contenido, orden, status, es_proyecto, videos)
  on table public.lecciones to authenticated;

commit;
