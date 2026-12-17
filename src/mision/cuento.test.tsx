import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CUENTOS, palabrasDe } from '@/contenido'
import { EstacionCuento } from './Cuento'
import { audioDeCuento, esCorrecta, palabraEnElTiempo, partesDelCuento, significado, trozosDeOracion } from './datosCuento'

const cuentoCan = CUENTOS.find((c) => c.tema === 'can')!

describe('datos del cuento', () => {
  it('un cuento armado por la IA con el mismo id que uno preparado no usa esa grabación', () => {
    const preparado = CUENTOS.find((c) => c.id === 'cuento-present-simple')!
    const otro = { ...preparado, oraciones: [{ en: 'Tom gets up at seven.', es: 'Tom se levanta a las siete.' }] }
    expect(audioDeCuento(preparado)).toBeDefined()
    expect(audioDeCuento(otro)).toBeUndefined()
  })

  it('cada cuento preparado tiene su grabación, con un tiempo por palabra y en orden', () => {
    for (const c of CUENTOS) {
      const audio = audioDeCuento(c)!
      const palabras = partesDelCuento(c.oraciones.map((o) => o.en))
        .flat()
        .filter((p) => p.palabra)
      expect(audio.palabras, c.id).toHaveLength(palabras.length)
      expect(palabras.map((p) => p.texto)).toEqual(c.oraciones.flatMap((o) => palabrasDe(o.en)))
      audio.palabras.forEach(([inicio, fin], i) => {
        expect(fin, `${c.id} palabra ${i}`).toBeGreaterThan(inicio)
        if (i > 0) expect(inicio).toBeGreaterThanOrEqual(audio.palabras[i - 1][0])
      })
      expect(existsSync(join('public', audio.archivo)), audio.archivo).toBe(true)
    }
  })

  it('las partes guardan los signos y numeran las palabras en todo el cuento', () => {
    const [a, b] = partesDelCuento(['"Can you sing?"', "No, I can't."])
    expect(a.map((p) => p.texto).join('')).toBe('"Can you sing?"')
    expect(b.flatMap((p) => (p.palabra ? [`${p.i}:${p.texto}`] : []))).toEqual(['3:No', '4:I', "5:can't"])
  })

  it('sabe qué palabra suena en cada momento', () => {
    const tiempos: [number, number][] = [
      [0.1, 0.4],
      [0.5, 0.9],
      [1.2, 1.6],
    ]
    expect(palabraEnElTiempo(tiempos, 0)).toBe(-1)
    expect(palabraEnElTiempo(tiempos, 0.6)).toBe(1)
    expect(palabraEnElTiempo(tiempos, 1)).toBe(1)
    expect(palabraEnElTiempo(tiempos, 5)).toBe(2)
  })

  it('significado sin importar mayúsculas, y corrección de las dos clases de pregunta', () => {
    expect(significado(cuentoCan, 'Jump')).toBe('saltar')
    const [opciones, , , vf] = cuentoCan.preguntas
    expect(esCorrecta(opciones, opciones.tipo === 'opciones' ? opciones.correcta : -1)).toBe(true)
    expect(esCorrecta(vf, vf.tipo === 'vf' && !vf.verdadera)).toBe(false)
  })
})

describe('EstacionCuento', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue()
  })
  afterEach(() => vi.restoreAllMocks())

  const mostrar = (onSeguir = vi.fn()) => {
    render(<EstacionCuento cuento={cuentoCan} acento="en-GB" idiomaKaty="es" reproducir={vi.fn()} pararVoz={vi.fn()} onSeguir={onSeguir} />)
    return onSeguir
  }

  it('al tocar una palabra la hace sonar y muestra qué significa', () => {
    mostrar()
    fireEvent.click(screen.getByRole('button', { name: /^jump:/ }))
    expect(screen.getByText(/= saltar/)).toBeInTheDocument()
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
  })

  it('si se equivoca, muestra la parte del cuento con la respuesta; si acierta, sigue', () => {
    const onSeguir = mostrar()
    fireEvent.click(screen.getByRole('button', { name: 'Ir a las preguntas' }))
    const respuestas = () => within(screen.getByRole('group', { name: 'Respuestas' }))

    // "What can the frog do?" — "Sing" no es.
    fireEvent.click(respuestas().getByRole('button', { name: 'Sing' }))
    expect(screen.getByText('The frog can jump very high.')).toBeInTheDocument()
    expect(respuestas().getByRole('button', { name: 'Sing' })).toBeDisabled()

    cuentoCan.preguntas.forEach((p, i) => {
      const correcta = p.tipo === 'opciones' ? p.opciones[p.correcta] : p.verdadera ? 'True' : 'False'
      fireEvent.click(respuestas().getByRole('button', { name: new RegExp(`^${correcta}`) }))
      expect(screen.getByRole('status')).toHaveTextContent('¡Muy bien!')
      fireEvent.click(screen.getByRole('button', { name: i === 4 ? 'Terminé el cuento' : 'Siguiente pregunta' }))
    })
    expect(onSeguir).toHaveBeenCalledTimes(1)
  })
})

describe('trozosDeOracion', () => {
  const texto = (o: string) =>
    trozosDeOracion(partesDelCuento([o])[0])
      .map((t) => ('espacio' in t ? '_' : `[${t.antes}${t.palabra.texto}${t.despues}]`))
      .join('')
  it('pega los signos a su palabra y deja los espacios entre palabras', () => {
    expect(texto('"Can you sing, Katy?"')).toBe('["Can]_[you]_[sing,]_[Katy?"]')
    expect(texto("No, I can't sing very well.")).toBe("[No,]_[I]_[can't]_[sing]_[very]_[well.]")
    expect(texto('"Is it under the bed?" No, it isn\'t.')).toBe('["Is]_[it]_[under]_[the]_[bed?"]_[No,]_[it]_[isn\'t.]')
  })
})
