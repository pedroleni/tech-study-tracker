# Vídeo flotante en las lecciones

**Estado:** 🚧 en curso

## Qué es

Una lección puede llevar hasta 4 vídeos de YouTube, cada uno con sus
capítulos. Al pulsar «Ver vídeo» se abre un reproductor flotante que sigue
a quien lee mientras hace scroll. Los capítulos van en una fila plegable
bajo el vídeo que muestra el capítulo en curso; al desplegarla, cada opción
salta al segundo exacto. En pantallas pequeñas o táctiles el reproductor es una
barra fija abajo.

## Configuración manual requerida

Aplicar `supabase/migrations/0011_lecciones_videos.sql` contra la base
remota (`supabase db push` o el SQL editor del dashboard). Ningún agente
puede hacerlo sin que el usuario lo haga a mano.

**Debe aplicarse antes de desplegar el front.** El formulario de lecciones
envía siempre `videos` al crear y al actualizar; si el front sale antes de
que exista la columna, PostgREST responde `PGRST204` y no se puede guardar
ninguna lección (ni desde el editor de admin ni desde `admin-sync`, que pasa
por él). Al revés no hay problema: con la migración aplicada, el front
anterior no envía `videos` y la columna toma su valor por defecto (`[]`).

## Alcance

- Columna `lecciones.videos` (`jsonb`, por defecto `[]`, máximo 4):
  `[{ youtubeId, titulo?, capitulos: [{ segundos, titulo }] }]`.
- Tipos `VideoLeccion` y `CapituloVideo`; `Leccion.videos` siempre es un
  array (`[]` si la fila trae `null` o algo que no sea array).
- El admin edita los vídeos desde el formulario de la lección (enlace de
  YouTube, título opcional y capítulos; en «Capítulos» se puede pegar la
  descripción completa y solo se guardan las líneas con formato `0:00 Título`).
- Con 2 o más vídeos, un selector de partes sobre el reproductor.
- La ventana se mueve por su asa, se pega a la esquina más cercana y se
  redimensiona desde una esquina del vídeo. En las esquinas de arriba queda
  siempre por debajo de la barra de navegación.
- Se puede minimizar (el reproductor sigue montado) y cerrar; al cambiar de
  lección se cierra.
- Si el vídeo no se puede cargar (bloqueador, error de YouTube), se muestra un
  aviso con enlace para abrirlo en YouTube.
- Escritorio = `(min-width: 1024px) and (pointer: fine)`: ventana flotante
  abajo a la derecha, 360 px de ancho por defecto, 16:9, ancho entre 280 y
  640 px, margen de 16 px. Esquina y ancho se recuerdan en `localStorage`
  (`tst:video-flotante` = `{ esquina, ancho }`).
- En el resto de dispositivos, barra fija abajo.

## Rutas y componentes

- `src/routes/LeccionPage.tsx`: botón «Ver vídeo» en la cabecera de la lección
  y estado de la ventana (abierta, minimizada); se cierra al navegar.
- `src/components/leccion/video-flotante/`: `VideoFlotante` (ventana o barra
  fija), `FilaCapitulos` (fila plegable con la lista de capítulos),
  `useVentanaFlotante` y `geometria` (posición, esquinas, tamaño y
  preferencias), `useMedidaReal` (alto real de la ventana).
- `src/lib/youtube/`: `api` (carga única de la IFrame API) y
  `useReproductorYoutube` (reproductor, estado y segundo actual).
- `src/lib/videos.ts`, `src/lib/hooks/useMediaQuery.ts`: utilidades de vídeos
  y consulta de escritorio.
- `src/components/leccion/VideosLeccionForm.tsx`: sección de vídeos del
  formulario de admin.
- Reproductor flotante con la API de iframe de YouTube
  (`https://www.youtube.com/iframe_api`) y `host: 'https://www.youtube-nocookie.com'`.

## SQL

`supabase/migrations/0011_lecciones_videos.sql`: añade la columna con
`check` de forma (array, ≤ 4) y vuelve a declarar las dos listas de columnas
con permiso de `insert` y `update` para `authenticated`, ahora con `videos`.

## Tests

- `src/lib/queries/lecciones.test.ts`: `videos` en el payload de crear, solo
  en el de actualizar si viene en el patch, y validación al mapear filas
  (`[]` con `null` o no array; se descartan los vídeos mal formados).
- `src/lib/videos.test.ts`: capítulos, enlaces de YouTube y `videosValidos`.
- `src/lib/youtube/useReproductorYoutube.test.tsx`: carga de la API, eventos
  del reproductor, saltos y segundo actual.
- `src/components/leccion/video-flotante/`: geometría, ventana
  (arrastre, esquinas bajo la barra de navegación, tamaño, modo barra,
  accesibilidad) y fila de capítulos (foco, accesibilidad).
- `src/components/leccion/LeccionForm.test.tsx` y
  `src/routes/AdminLeccionFormPage.test.tsx`: formulario de vídeos y paso de
  `videos` al crear y al actualizar.
- `src/routes/PublicPages.test.tsx`: botón «Ver vídeo» y carga de la API solo
  al abrir.

## Checkpoints de seguridad

- La RLS se hereda de `lecciones`: no hay políticas nuevas.
- Permisos de columna: `videos` está en las listas de `insert` y `update`
  re-declaradas; sin ello el admin no podría escribirla.
- Se usa `youtube-nocookie.com`, sin `sandbox` en el iframe.
- Nada de YouTube se carga antes del clic en «Ver vídeo»: ni el script ni
  el iframe.
