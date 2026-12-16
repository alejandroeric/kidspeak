// Solo para tests: contesta bien las 5 preguntas de un cuento, como lo haría la alumna.
import { fireEvent, screen, within } from '@testing-library/react'
import type { CuentoDeUnidad } from '@/contenido'

export function contestarBienElCuento(cuento: CuentoDeUnidad) {
  fireEvent.click(screen.getByRole('button', { name: 'Ir a las preguntas' }))
  cuento.preguntas.forEach((p, i) => {
    const correcta = p.tipo === 'opciones' ? p.opciones[p.correcta] : p.verdadera ? 'True' : 'False'
    fireEvent.click(within(screen.getByRole('group', { name: 'Respuestas' })).getByRole('button', { name: new RegExp(`^${correcta}`) }))
    fireEvent.click(screen.getByRole('button', { name: i === cuento.preguntas.length - 1 ? 'Terminé el cuento' : 'Siguiente pregunta' }))
  })
}
