import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FilaCapitulos } from './FilaCapitulos'

const capitulos = [
  { segundos: 0, titulo: 'Introducción' },
  { segundos: 65, titulo: 'Un array de platos' },
  { segundos: 192, titulo: 'Un array de platos' },
  { segundos: 300, titulo: 'Objetos' },
  { segundos: 400, titulo: 'Funciones' },
  { segundos: 500, titulo: 'Cierre' },
]

function pintar(extra: Partial<Parameters<typeof FilaCapitulos>[0]> = {}) {
  const onElegir = vi.fn()
  render(
    <FilaCapitulos
      capitulos={capitulos}
      actual={1}
      onElegir={onElegir}
      haciaArriba={false}
      {...extra}
    />,
  )
  return onElegir
}

describe('FilaCapitulos', () => {
  it('plegada muestra el capítulo actual y su posición', () => {
    pintar()
    const fila = screen.getByRole('button', {
      name: 'Un array de platos · 2/6',
    })
    expect(fila).toHaveAttribute('aria-expanded', 'false')
  })

  it('al pulsar se despliega con todas las opciones', async () => {
    pintar()
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    expect(screen.getByRole('button', { name: /2\/6/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
    expect(screen.getByRole('button', { name: '1:05 Un array de platos' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('elegir una opción salta a ese segundo y se pliega', async () => {
    const onElegir = pintar()
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    await userEvent.click(screen.getByRole('button', { name: '3:12 Un array de platos' }))
    expect(onElegir).toHaveBeenCalledWith(192)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('Escape la pliega', async () => {
    pintar()
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: /2\/6/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('sin capítulos no pinta nada', () => {
    const { container } = render(
      <FilaCapitulos capitulos={[]} actual={-1} onElegir={vi.fn()} haciaArriba={false} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('con haciaArriba la lista va antes de la fila; sin él, después', async () => {
    const { unmount } = render(
      <FilaCapitulos capitulos={capitulos} actual={1} onElegir={vi.fn()} haciaArriba />,
    )
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    const antes = screen
      .getByRole('list')
      .compareDocumentPosition(screen.getByRole('button', { name: /2\/6/ }))
    expect(antes & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    unmount()

    render(
      <FilaCapitulos capitulos={capitulos} actual={1} onElegir={vi.fn()} haciaArriba={false} />,
    )
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    const despues = screen
      .getByRole('list')
      .compareDocumentPosition(screen.getByRole('button', { name: /2\/6/ }))
    expect(despues & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })

  it('sin haciaArriba la lista se despliega hacia abajo', async () => {
    pintar()
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    expect(screen.getByRole('list')).toHaveClass('absolute', 'top-full')
  })

  it('al elegir un capítulo el foco vuelve al botón de la fila', async () => {
    pintar()
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    await userEvent.click(screen.getByRole('button', { name: '3:12 Un array de platos' }))
    expect(screen.getByRole('button', { name: /2\/6/ })).toHaveFocus()
  })

  it('con Escape el foco queda en el botón de la fila', async () => {
    pintar()
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    screen.getByRole('button', { name: '0:00 Introducción' }).focus()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: /2\/6/ })).toHaveFocus()
  })

  it('no tiene violaciones de accesibilidad con la lista desplegada', async () => {
    const { container } = render(
      <FilaCapitulos capitulos={capitulos} actual={1} onElegir={vi.fn()} haciaArriba={false} />,
    )
    await userEvent.click(screen.getByRole('button', { name: /2\/6/ }))
    const r = await axe(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(r.violations).toEqual([])
  })
})
