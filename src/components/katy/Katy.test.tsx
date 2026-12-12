import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EMOCIONES } from './emociones'
import { Katy } from './Katy'

describe('Katy', () => {
  it.each(EMOCIONES)('se muestra %s con su nombre accesible', (emocion) => {
    render(<Katy emocion={emocion} />)
    const katy = screen.getByRole('img', { name: `Katy ${emocion}` })
    expect(katy).toHaveAttribute('data-emocion', emocion)
  })

  it('cada emoción se ve distinta (no son el mismo dibujo)', () => {
    const dibujos = EMOCIONES.map((emocion) => {
      const { container, unmount } = render(<Katy emocion={emocion} />)
      const svg = container.querySelector('svg')!.cloneNode(true) as SVGElement
      svg.removeAttribute('data-emocion')
      svg.removeAttribute('aria-label')
      unmount()
      return svg.innerHTML.replace(/_r_\w+_/g, '')
    })
    expect(new Set(dibujos).size).toBe(EMOCIONES.length)
  })

  it('decorativa queda oculta para lectores de pantalla', () => {
    const { container } = render(<Katy emocion="contenta" decorativa />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('usa el tamaño pedido', () => {
    render(<Katy emocion="pensando" tamano={48} />)
    const katy = screen.getByRole('img')
    expect(katy).toHaveAttribute('width', '48')
    expect(katy).toHaveAttribute('height', '48')
  })
})
