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

  it('cada emoción usa su propia ilustración', () => {
    const imagenes = EMOCIONES.map((emocion) => {
      const { unmount } = render(<Katy emocion={emocion} />)
      const src = screen.getByRole('img').getAttribute('src')
      unmount()
      return src
    })
    expect(new Set(imagenes).size).toBe(EMOCIONES.length)
  })

  it('decorativa queda oculta para lectores de pantalla', () => {
    const { container } = render(<Katy emocion="contenta" decorativa />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(container.querySelector('img')).toHaveAttribute('aria-hidden', 'true')
  })

  it('usa el tamaño pedido', () => {
    render(<Katy emocion="pensando" tamano={48} />)
    const katy = screen.getByRole('img')
    expect(katy).toHaveAttribute('width', '48')
    expect(katy).toHaveAttribute('height', '48')
  })
})
