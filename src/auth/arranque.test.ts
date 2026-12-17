import { describe, expect, it } from 'vitest'
import { arrancar, type PasosArranque } from './arranque'

function pasos(recordado: boolean, esMiembro: boolean) {
  const orden: string[] = []
  const p: PasosArranque = {
    recordado,
    verificar: async () => {
      orden.push('verificar')
      return esMiembro
    },
    abrir: async () => void orden.push('abrir'),
    negar: () => void orden.push('negar'),
    sincronizar: async () => void orden.push('sincronizar'),
    vigente: () => true,
  }
  return { p, orden }
}

describe('arranque de la app', () => {
  it('si esta compu ya sabe que es miembro, abre antes de preguntar a la base (sin internet no espera)', async () => {
    const { p, orden } = pasos(true, true)
    await arrancar(p)
    expect(orden).toEqual(['abrir', 'verificar', 'sincronizar'])
  })

  it('la primera vez pregunta antes de abrir', async () => {
    const { p, orden } = pasos(false, true)
    await arrancar(p)
    expect(orden).toEqual(['verificar', 'abrir', 'sincronizar'])
  })

  it('si la base dice que ya no es miembro, muestra el aviso aunque lo recordara', async () => {
    const { p, orden } = pasos(true, false)
    await arrancar(p)
    expect(orden).toEqual(['abrir', 'verificar', 'negar'])
  })
})
