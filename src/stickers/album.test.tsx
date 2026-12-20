import { existsSync } from 'node:fs'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { clipIngles } from '@/voz/catalogo'
import { Album } from './Album'
import { ALBUM } from './catalogo'
import { Festejo } from './Festejo'

describe('álbum de stickers', () => {
  it('cada sticker tiene su dibujo liviano, y los que están en inglés su audio grabado', () => {
    for (const s of ALBUM) {
      expect(existsSync(`public/img/stickers/${s.id}.webp`), s.id).toBe(true)
      if (s.en) expect(clipIngles(s.en).archivo, s.en).toBeDefined()
    }
  })

  it('muestra cuántos tiene, los días, los ganados con su texto y los que faltan con la pista', () => {
    render(<Album ganados={['sticker_preguntar', 'sticker2_tarea']} diasPracticados={3} preferencias={PREFERENCIAS_INICIALES} onVolver={vi.fn()} />)
    expect(screen.getByText(`Tenés 2 de ${ALBUM.length} stickers.`)).toBeInTheDocument()
    expect(screen.getByText('Practicaste 3 días.')).toBeInTheDocument()
    const primeras = screen.getByRole('region', { name: 'Primeras veces' })
    expect(within(primeras).getByText('Asking is brave!')).toBeInTheDocument()
    expect(within(primeras).getByText('¡Preguntar es de valientes!')).toBeInTheDocument()
    expect(within(primeras).getByRole('button', { name: 'Escuchar: Asking is brave!' })).toBeInTheDocument()
    expect(within(primeras).getByText('¡Tarea lista!')).toBeInTheDocument()
    // El del cuento todavía no: silueta y pista, sin el texto del sticker.
    const cuentos = screen.getByRole('region', { name: 'Cuentos, repasos y tu voz' })
    expect(within(cuentos).getByText('Leé un cuento y contestá las preguntas')).toBeInTheDocument()
    expect(within(cuentos).getAllByText('Leé otro cuento y contestá las preguntas')).toHaveLength(2)
    expect(within(cuentos).queryByText('You read a story in English!')).toBeNull()
  })

  it('Volver vuelve', () => {
    const onVolver = vi.fn()
    render(<Album ganados={[]} diasPracticados={0} preferencias={PREFERENCIAS_INICIALES} onVolver={onVolver} />)
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
    expect(onVolver).toHaveBeenCalled()
  })
})

describe('festejo de un sticker nuevo', () => {
  it('es un diálogo con el sticker, su traducción y el foco en el botón', () => {
    const onPegar = vi.fn()
    render(<Festejo sticker="sticker_cuento" quedan={0} preferencias={PREFERENCIAS_INICIALES} onPegar={onPegar} />)
    const dialogo = screen.getByRole('dialog', { name: '¡Ganaste un sticker!' })
    expect(within(dialogo).getByRole('img', { name: 'You read a story in English! (¡Leíste un cuento en inglés!)' })).toBeInTheDocument()
    const boton = screen.getByRole('button', { name: 'Pegarlo en mi álbum' })
    expect(boton).toHaveFocus()
    fireEvent.click(boton)
    expect(onPegar).toHaveBeenCalled()
  })

  it('si hay más, el botón lo avisa; Escape también lo pega', () => {
    const onPegar = vi.fn()
    render(<Festejo sticker="sticker2_tarea" quedan={1} preferencias={PREFERENCIAS_INICIALES} onPegar={onPegar} />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onPegar).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Pegarlo y ver el otro' })).toBeInTheDocument()
  })
})
