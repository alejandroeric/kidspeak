import { createHash } from 'node:crypto'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { EjercicioDeUnidad } from '@/contenido'
import { armarMisionDeUnidad, mezclarBloques, type Mision } from '@/mision/mision'
import { PantallaMision } from '@/mision/PantallaMision'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { enDosTandas, type Carga, type RespuestaArmar } from '@/unidades/servicio'
import { ProveedorFalso } from '../../supabase/functions/_shared/ia/proveedor.ts'
import { armarUnidad } from '../../supabase/functions/_shared/unidad/armar.ts'
import { respuestasDeUnidad, unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba.ts'
import { contestarBienElCuento } from '@/mision/pruebasCuento'
import { CargarTarea } from './CargarTarea'

const boton = (nombre: string | RegExp) => screen.getByRole('button', { name: nombre })

/** "there-is" no está preparado: la IA falsa devuelve la unidad de prueba pasada a ese tema. */
function unidadThereIs() {
  const u = unidadDePrueba()
  u.tema.id = 'there-is'
  u.tema.prerrequisitos = ['to-be']
  for (const e of u.ejercicios) e.tema = 'there-is'
  for (const e of u.estrategias) e.tema = 'there-is'
  return u
}

/** El servidor de verdad (la lógica de armar-unidad), con la IA falsa y caché en memoria. */
function servidorFalso() {
  const ia = new ProveedorFalso({
    respuestas: {
      'leer-tarea': JSON.stringify({ tema: 'there-is', vocabulario: ['park'], consignas: [], oraciones: [], textoExtraido: 'There is a park.' }),
      ...respuestasDeUnidad(unidadThereIs()),
    },
  })
  const cache = new Map<string, unknown>()
  // Como el servicio de verdad: dos pedidos al servidor si la primera tanda queda a medias.
  const armar = (carga: Carga, alTerminarLaTeoria?: () => void): Promise<RespuestaArmar> =>
    enDosTandas(async () => {
      const r = await armarUnidad(
        { imagenesBase64: carga.imagenesBase64, texto: carga.texto, apodo: 'Pupi' },
        {
          ia,
          cache: { leer: async (c) => cache.get(c) ?? null, guardar: async (c, _t, v) => void cache.set(c, v) },
          sumarLlamada: async () => true,
          devolverLlamada: async () => {},
          hash: async (t) => createHash('sha256').update(t).digest('hex'),
        },
      )
      return r.estado === 'lista' ? { ...r, unidadId: 'u1' } : r
    }, alTerminarLaTeoria)
  return { ia, armar }
}

function resolverBien(e: EjercicioDeUnidad) {
  if (e.tipo === 'completar') {
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Opciones' })).getByRole('button', { name: e.respuestas.find((r) => e.opciones.includes(r))! }),
    )
  } else if (e.tipo === 'ordenar') {
    const mezclados = mezclarBloques(e.bloques, e.id)
    for (const b of e.bloques) {
      const i = mezclados.indexOf(b)
      fireEvent.click(screen.getAllByRole('button', { name: /tocá para ponerlo/ }).find((el) => el.textContent?.startsWith(mezclados[i].texto))!)
    }
    fireEvent.click(boton('Comprobar la oración'))
  } else {
    fireEvent.click(within(screen.getByRole('group', { name: 'Palabras de la oración' })).getAllByRole('button')[e.indiceError])
    fireEvent.click(within(screen.getByRole('group', { name: '¿Cómo va bien?' })).getByRole('button', { name: e.correccion }))
  }
}

/** Lo mismo que hace la app: cargar la tarea y, cuando está lista, abrir su Misión. */
function CargaYMision({ armar, onTerminar }: { armar: (c: Carga) => Promise<RespuestaArmar>; onTerminar: (t: string) => void }) {
  const [mision, setMision] = useState<Mision | null>(null)
  if (mision)
    return (
      <PantallaMision
        perfilId="p1"
        preferencias={PREFERENCIAS_INICIALES}
        inicial={mision}
        onIntento={vi.fn()}
        onTerminar={onTerminar}
        onSalir={vi.fn()}
      />
    )
  return (
    <CargarTarea
      perfilId="p1"
      nivelLectura="preA1"
      armar={armar}
      comprimir={async () => 'FOTO'}
      onLista={(u) => setMision(armarMisionDeUnidad(u.unidad!))}
      onElegirPreparado={vi.fn()}
      onVolver={vi.fn()}
    />
  )
}

const subirFoto = (container: HTMLElement) =>
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [new File(['x'], 'tarea.jpg', { type: 'image/jpeg' })] } })

describe('Cargar mi tarea (punta a punta, con la IA falsa)', () => {
  it('carga una foto, la IA arma la unidad y se completa la Misión', async () => {
    const { ia, armar: pedirAlServidor } = servidorFalso()
    const armar = vi.fn(pedirAlServidor)
    const onTerminar = vi.fn()
    const { container } = render(<CargaYMision armar={armar} onTerminar={onTerminar} />)

    expect(boton('Armar mi Misión')).toBeDisabled()
    subirFoto(container)
    expect(await screen.findByRole('img', { name: 'Foto 1' })).toBeInTheDocument()
    fireEvent.click(boton('Armar mi Misión'))

    expect(await screen.findByRole('heading', { name: /Misión: .*Can/ })).toBeInTheDocument()
    // Se mandó la foto comprimida; la unidad la armó la IA y la controló el código.
    expect(ia.pedidos.map((p) => p.tipo)).toEqual(['leer-tarea', 'armar-tema', 'armar-ejercicios', 'armar-cuento'])
    expect(ia.pedidos[0]).toMatchObject({ imagenesBase64: ['FOTO'] })

    fireEvent.click(boton('Seguir'))
    // Escuchá y mirá: 6 ejemplos (o los que haya).
    for (let i = 1; i < 6 && screen.queryByRole('button', { name: 'Siguiente ejemplo' }); i++) fireEvent.click(boton('Siguiente ejemplo'))
    fireEvent.click(boton('Seguir'))
    // La misma unidad que devolvió el servidor, con los ejercicios de más fácil a más difícil.
    const armada = await armar.mock.results[0].value
    const mision = armarMisionDeUnidad((armada as Extract<RespuestaArmar, { estado: 'lista' }>).unidad!)
    for (const estacion of mision.estaciones.filter((e) => e.ejercicios.length)) {
      for (const e of estacion.ejercicios) {
        expect(e.tema).toBe('there-is')
        resolverBien(e)
        fireEvent.click(boton('Siguiente'))
      }
    }
    // El cuento que escribió la IA, ya controlado (le puso el tema de la tarea).
    expect(screen.getByRole('heading', { name: mision.cuento!.titulo })).toBeInTheDocument()
    contestarBienElCuento(mision.cuento!)
    fireEvent.click(boton('Terminar la Misión'))
    expect(onTerminar).toHaveBeenCalledWith('there-is')
  })

  it('si la tarea es de un nivel más alto que el perfil, avisa y deja empezar por el tema anterior', async () => {
    const onLista = vi.fn()
    const onElegirPreparado = vi.fn()
    const armar = async (): Promise<RespuestaArmar> => ({
      estado: 'lista',
      tema: 'there-is',
      nivel: 'A1',
      origen: 'generado',
      vocabulario: [],
      textoExtraido: '',
      unidad: unidadThereIs(),
      claveCache: 'c',
      unidadId: 'u1',
    })
    render(
      <CargarTarea perfilId="p1" nivelLectura="preA1" armar={armar} onLista={onLista} onElegirPreparado={onElegirPreparado} onVolver={vi.fn()} />,
    )
    fireEvent.change(screen.getByLabelText('Texto de la tarea'), { target: { value: 'There is a cat.' } })
    fireEvent.click(boton('Armar mi Misión'))
    expect(await screen.findByRole('heading', { name: 'Es un poquito más difícil' })).toBeInTheDocument()
    fireEvent.click(boton(/Empezar por/))
    expect(onElegirPreparado).toHaveBeenCalledWith('to-be')
    expect(onLista).not.toHaveBeenCalled()
  })

  it('se elige el nivel antes de leer: viene "Como viene la tarea", y si se elige otro se manda y no hay aviso', async () => {
    const onLista = vi.fn()
    const armar = vi.fn(async (carga: Carga): Promise<RespuestaArmar> => ({
      estado: 'lista',
      tema: 'there-is',
      nivel: carga.nivel ?? 'preA1',
      origen: 'generado',
      vocabulario: [],
      textoExtraido: '',
      unidad: unidadThereIs(),
      claveCache: 'c',
      unidadId: 'u1',
    }))
    render(<CargarTarea perfilId="p1" nivelLectura="preA1" armar={armar} onLista={onLista} onElegirPreparado={vi.fn()} onVolver={vi.fn()} />)
    expect(screen.getByRole('radio', { name: 'Como viene la tarea' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: /Avanzado/ }))
    fireEvent.change(screen.getByLabelText('Texto de la tarea'), { target: { value: 'There is a cat.' } })
    fireEvent.click(boton('Armar mi Misión'))
    await vi.waitFor(() => expect(onLista).toHaveBeenCalledWith(expect.objectContaining({ nivel: 'B1' })))
    expect(armar.mock.calls[0][0]).toMatchObject({ nivel: 'B1' })
  })

  it('al llegar al tope del día responde con amabilidad y sin "probar otra vez"', async () => {
    render(
      <CargarTarea
        perfilId="p1"
        nivelLectura="preA1"
        armar={async () => ({ estado: 'tope' })}
        onLista={vi.fn()}
        onElegirPreparado={vi.fn()}
        onVolver={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('Texto de la tarea'), { target: { value: 'tarea' } })
    fireEvent.click(boton('Armar mi Misión'))
    expect(await screen.findByRole('heading', { name: 'Por hoy ya leí muchas tareas' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Probar otra vez' })).toBeNull()
  })

  it('si no pudo armarla, ofrece practicar el tema preparado más cercano', async () => {
    const onElegirPreparado = vi.fn()
    render(
      <CargarTarea
        perfilId="p1"
        nivelLectura="preA1"
        armar={async () => ({ estado: 'sin-unidad', tema: 'there-is', temaPreparado: 'to-be' })}
        onLista={vi.fn()}
        onElegirPreparado={onElegirPreparado}
        onVolver={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('Texto de la tarea'), { target: { value: 'tarea' } })
    fireEvent.click(boton('Armar mi Misión'))
    fireEvent.click(await screen.findByRole('button', { name: /Practicar/ }))
    expect(onElegirPreparado).toHaveBeenCalledWith('to-be')
  })

  it('si tardó demasiado, lo dice y deja probar otra vez', async () => {
    render(
      <CargarTarea
        perfilId="p1"
        nivelLectura="preA1"
        armar={async () => ({ estado: 'tardo' })}
        onLista={vi.fn()}
        onElegirPreparado={vi.fn()}
        onVolver={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('Texto de la tarea'), { target: { value: 'tarea' } })
    fireEvent.click(boton('Armar mi Misión'))
    expect(await screen.findByRole('heading', { name: 'Está tardando mucho' })).toBeInTheDocument()
    fireEvent.click(boton('Probar otra vez'))
    expect(screen.getByLabelText('Texto de la tarea')).toBeInTheDocument()
  })
})
