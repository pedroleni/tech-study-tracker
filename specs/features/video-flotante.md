# Vídeo flotante en las lecciones

**Estado:** 🚧 en curso

## Qué es

Una lección puede llevar hasta 4 vídeos de YouTube, cada uno con sus
capítulos. Al pulsar «Ver vídeo» se abre un reproductor flotante que sigue
a quien lee mientras hace scroll, y cada capítulo es un enlace que salta al
segundo exacto. En pantallas pequeñas o táctiles el reproductor es una
barra fija abajo.

## Configuración manual requerida

Aplicar `supabase/migrations/0011_lecciones_videos.sql` contra la base
remota (`supabase db push` o el SQL editor del dashboard). Ningún agente
puede hacerlo sin que el usuario lo haga a mano.

## Alcance

- Columna `lecciones.videos` (`jsonb`, por defecto `[]`, máximo 4):
  `[{ youtubeId, titulo?, capitulos: [{ segundos, titulo }] }]`.
- Tipos `VideoLeccion` y `CapituloVideo`; `Leccion.videos` siempre es un
  array (`[]` si la fila trae `null` o algo que no sea array).
- El admin edita los vídeos desde el formulario de la lección.
- Escritorio = `(min-width: 1024px) and (pointer: fine)`: ventana flotante
  abajo a la derecha, 360 px de ancho por defecto, 16:9, ancho entre 280 y
  640 px, margen de 16 px. Esquina y ancho se recuerdan en `localStorage`
  (`tst:video-flotante` = `{ esquina, ancho }`).
- En el resto de dispositivos, barra fija abajo.

## Rutas y componentes

- `LeccionPage` muestra los botones y los capítulos de la lección.
- Reproductor flotante con la API de iframe de YouTube
  (`https://www.youtube.com/iframe_api`) y `host: 'https://www.youtube-nocookie.com'`.

## SQL

`supabase/migrations/0011_lecciones_videos.sql`: añade la columna con
`check` de forma (array, ≤ 4) y vuelve a declarar las dos listas de columnas
con permiso de `insert` y `update` para `authenticated`, ahora con `videos`.

## Tests

- `src/lib/queries/lecciones.test.ts`: `videos` en el payload de crear, solo
  en el de actualizar si viene en el patch, y `[]` al mapear filas con
  `videos` nulo o que no sea array.

## Checkpoints de seguridad

- La RLS se hereda de `lecciones`: no hay políticas nuevas.
- Permisos de columna: `videos` está en las listas de `insert` y `update`
  re-declaradas; sin ello el admin no podría escribirla.
- Se usa `youtube-nocookie.com`, sin `sandbox` en el iframe.
- Nada de YouTube se carga antes del clic en «Ver vídeo»: ni el script ni
  el iframe.
