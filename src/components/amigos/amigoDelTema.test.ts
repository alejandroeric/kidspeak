import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CUENTOS, TEMAS } from '@/contenido'
import { escenaDeCuento } from '@/mision/datosCuento'
import { amigoDelTema } from './amigoDelTema'

const existe = (ruta: string) => existsSync(`public/img/${ruta}.webp`)

describe('dibujos de los amigos y de los cuentos', () => {
  it('cada tema de siempre tiene su propio amigo, y el dibujo existe', () => {
    const amigos = TEMAS.map((t) => amigoDelTema(t.id))
    expect(new Set(amigos).size).toBe(TEMAS.length)
    for (const a of amigos) expect(existe(`amigos/${a}`)).toBe(true)
  })

  it('un tema cargado por ella siempre tiene el mismo amigo', () => {
    expect(amigoDelTema('past-simple')).toBe(amigoDelTema('past-simple'))
    expect(existe(`amigos/${amigoDelTema('past-simple')}`)).toBe(true)
  })

  it('cada cuento preparado muestra su escena', () => {
    for (const c of CUENTOS) {
      const escena = escenaDeCuento(c)
      if (escena) expect(existe(`cuentos/${escena.archivo}`)).toBe(true)
    }
  })

  it('un cuento de la IA con el mismo id pero otro texto no lleva la escena', () => {
    const [cuento] = CUENTOS
    expect(escenaDeCuento({ id: cuento.id, oraciones: [{ ...cuento.oraciones[0], en: 'Another story.' }] })).toBeUndefined()
  })
})
