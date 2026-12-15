import { describe, expect, it } from 'vitest'
import {
  capituloActual,
  extraerYoutubeId,
  formatearCapitulos,
  formatearTiempo,
  parsearCapitulos,
  videosValidos,
} from './videos'

describe('parsearCapitulos', () => {
  it('lee minutos y horas', () => {
    expect(
      parsearCapitulos('0:00 Introducción\n3:12 Un array de platos\n1:02:05 Final'),
    ).toEqual([
      { segundos: 0, titulo: 'Introducción' },
      { segundos: 192, titulo: 'Un array de platos' },
      { segundos: 3725, titulo: 'Final' },
    ])
  })

  it('extrae solo los capítulos de una descripción entera de YouTube', () => {
    const descripcion = [
      'En esta lección vemos cómo se aplican estilos en React.',
      '',
      '0:00 Introducción',
      '1:05 Qué es style',
      '4:30 Clases con className',
      '',
      'Lección 6 completa: https://youtu.be/rVZTivA8Stg',
      '',
      '#react #javascript #programacion',
    ].join('\n')
    expect(parsearCapitulos(descripcion)).toEqual([
      { segundos: 0, titulo: 'Introducción' },
      { segundos: 65, titulo: 'Qué es style' },
      { segundos: 270, titulo: 'Clases con className' },
    ])
  })

  it('ordena por segundos', () => {
    expect(parsearCapitulos('2:00 B\n0:10 A')).toEqual([
      { segundos: 10, titulo: 'A' },
      { segundos: 120, titulo: 'B' },
    ])
  })

  it('ignora segundos de 60 o más', () => {
    expect(parsearCapitulos('3:75 Mal')).toEqual([])
  })

  it('ignora minutos de 60 o más cuando hay horas', () => {
    expect(parsearCapitulos('1:75:00 Mal')).toEqual([])
  })

  it('con tiempos repetidos se queda la primera', () => {
    expect(parsearCapitulos('1:00 Primera\n1:00 Segunda')).toEqual([
      { segundos: 60, titulo: 'Primera' },
    ])
  })

  it('recorta el título', () => {
    expect(parsearCapitulos('  0:05    Hola  ')).toEqual([{ segundos: 5, titulo: 'Hola' }])
  })

  it('texto vacío da lista vacía', () => {
    expect(parsearCapitulos('')).toEqual([])
  })
})

describe('formatearTiempo', () => {
  it('formatea minutos y horas', () => {
    expect(formatearTiempo(0)).toBe('0:00')
    expect(formatearTiempo(192)).toBe('3:12')
    expect(formatearTiempo(3725)).toBe('1:02:05')
  })
})

describe('formatearCapitulos', () => {
  it('es la inversa de parsearCapitulos', () => {
    const t = '0:00 Introducción\n3:12 Un array de platos\n1:02:05 Final'
    expect(formatearCapitulos(parsearCapitulos(t))).toBe(t)
  })
})

describe('extraerYoutubeId', () => {
  it.each([
    ['https://youtu.be/IX6-BnBUtJA', 'IX6-BnBUtJA'],
    ['https://youtu.be/IX6-BnBUtJA?si=x', 'IX6-BnBUtJA'],
    ['https://www.youtube.com/watch?v=rVZTivA8Stg&t=30s', 'rVZTivA8Stg'],
    ['https://youtube.com/shorts/7UZHn-B9Vrs', '7UZHn-B9Vrs'],
    ['Om1zJ7uW-00', 'Om1zJ7uW-00'],
    ['  Om1zJ7uW-00  ', 'Om1zJ7uW-00'],
  ])('%s', (entrada, esperado) => {
    expect(extraerYoutubeId(entrada)).toBe(esperado)
  })

  it.each(['https://vimeo.com/123', '', 'abc', 'hola mundo!', 'abcdefghij?'])(
    'rechaza %j',
    (entrada) => {
      expect(extraerYoutubeId(entrada)).toBeNull()
    },
  )
})

describe('capituloActual', () => {
  const c = [
    { segundos: 0, titulo: 'a' },
    { segundos: 192, titulo: 'b' },
    { segundos: 400, titulo: 'c' },
  ]
  it('devuelve el índice del capítulo en curso', () => {
    expect(capituloActual(c, 0)).toBe(0)
    expect(capituloActual(c, 191.9)).toBe(0)
    expect(capituloActual(c, 192)).toBe(1)
    expect(capituloActual(c, 9999)).toBe(2)
  })
  it('antes del primero devuelve 0', () => {
    expect(capituloActual([{ segundos: 30, titulo: 'a' }], 10)).toBe(0)
  })
  it('lista vacía devuelve -1', () => {
    expect(capituloActual([], 5)).toBe(-1)
  })
})

describe('videosValidos', () => {
  it('lo que no es lista da []', () => {
    expect(videosValidos(null)).toEqual([])
    expect(videosValidos({})).toEqual([])
    expect(videosValidos('x')).toEqual([])
  })

  it('descarta elementos sin youtubeId válido', () => {
    expect(
      videosValidos([
        { youtubeId: 'corto', capitulos: [] },
        { capitulos: [] },
        null,
        { youtubeId: 'IX6-BnBUtJA', capitulos: [] },
      ]),
    ).toEqual([{ youtubeId: 'IX6-BnBUtJA', titulo: undefined, capitulos: [] }])
  })

  it('descarta capítulos inválidos y tolera que falten', () => {
    const r = videosValidos([
      {
        youtubeId: 'IX6-BnBUtJA',
        titulo: 'Vídeo',
        capitulos: [
          { segundos: 0, titulo: 'ok' },
          { segundos: -1, titulo: 'neg' },
          { segundos: Infinity, titulo: 'inf' },
          { segundos: '5', titulo: 'texto' },
          { segundos: 5, titulo: 3 },
          { segundos: 5 },
        ],
      },
      { youtubeId: 'rVZTivA8Stg' },
    ])
    expect(r[0].capitulos).toEqual([{ segundos: 0, titulo: 'ok' }])
    expect(r[0].titulo).toBe('Vídeo')
    expect(r[1].capitulos).toEqual([])
  })

  it('título vacío pasa a undefined', () => {
    expect(
      videosValidos([{ youtubeId: 'IX6-BnBUtJA', titulo: '  ', capitulos: [] }])[0].titulo,
    ).toBeUndefined()
  })

  it('devuelve como máximo 4', () => {
    const v = Array.from({ length: 6 }, () => ({ youtubeId: 'IX6-BnBUtJA', capitulos: [] }))
    expect(videosValidos(v)).toHaveLength(4)
  })
})
