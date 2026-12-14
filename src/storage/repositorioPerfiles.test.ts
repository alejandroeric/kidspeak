import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { beforeEach, describe, expect, it } from 'vitest'
import { perfilVacio, type Perfil } from '@/perfil/perfil'
import { crearRepositorioIntentos } from './repositorioIntentos'
import { crearRepositorioPerfiles, type FuentePerfiles } from './repositorioPerfiles'

// Nube falsa en memoria, con un interruptor para simular que no hay internet.
function nubeFalsa() {
  const datos = new Map<string, Perfil>()
  let conectada = true
  let subidas = 0
  const fuente: FuentePerfiles = {
    async traer() {
      if (!conectada) throw new Error('sin red')
      return [...datos.values()].map((p) => structuredClone(p))
    },
    async subir(p) {
      if (!conectada) throw new Error('sin red')
      subidas++
      datos.set(p.id, structuredClone(p))
    },
  }
  return {
    fuente,
    datos,
    desconectar: () => (conectada = false),
    conectar: () => (conectada = true),
    subidas: () => subidas,
  }
}

const perfil = (cambios: Partial<Perfil> = {}): Perfil => ({
  ...perfilVacio(),
  id: 'p1',
  apodo: 'Lu',
  fechaNacimiento: '2016-05-01',
  grado: 4,
  actualizadoEn: '2026-12-12T10:00:00.000Z',
  ...cambios,
})

let usuario = 0
beforeEach(() => {
  usuario++ // base local nueva en cada test
})

describe('repositorio de perfiles', () => {
  it('sin internet guarda local, queda pendiente y se sigue leyendo', async () => {
    const nube = nubeFalsa()
    nube.desconectar()
    const repo = crearRepositorioPerfiles(`u${usuario}`, nube.fuente)

    await repo.guardar(perfil())
    expect(await repo.obtener()).toMatchObject({ apodo: 'Lu' })
    expect(await repo.cantidadPendientes()).toBe(1)
    expect(await repo.sincronizar()).toBe('sin-conexion')
    expect(await repo.cantidadPendientes()).toBe(1)
    expect(nube.datos.size).toBe(0)
  })

  it('al volver internet sube lo pendiente y vacía la cola', async () => {
    const nube = nubeFalsa()
    nube.desconectar()
    const repo = crearRepositorioPerfiles(`u${usuario}`, nube.fuente)
    await repo.guardar(perfil())

    nube.conectar()
    expect(await repo.sincronizar()).toBe('ok')
    expect(await repo.cantidadPendientes()).toBe(0)
    expect(nube.datos.get('p1')).toMatchObject({ apodo: 'Lu' })
  })

  it('en otra máquina (base local vacía) baja el perfil de la nube', async () => {
    const nube = nubeFalsa()
    nube.datos.set('p1', perfil({ apodo: 'Desde la nube' }))
    const repo = crearRepositorioPerfiles(`u${usuario}`, nube.fuente)

    expect(await repo.obtener()).toBeNull()
    await repo.sincronizar()
    expect(await repo.obtener()).toMatchObject({ apodo: 'Desde la nube' })
  })

  it('si en la nube hay una versión más nueva, gana la nube y no se sube la vieja', async () => {
    const nube = nubeFalsa()
    const repo = crearRepositorioPerfiles(`u${usuario}`, nube.fuente)
    nube.desconectar()
    await repo.guardar(perfil({ apodo: 'Vieja', actualizadoEn: '2026-12-12T10:00:00.000Z' }))
    nube.datos.set('p1', perfil({ apodo: 'Nueva', actualizadoEn: '2026-12-12T11:00:00.000Z' }))

    nube.conectar()
    await repo.sincronizar()
    expect(nube.subidas()).toBe(0)
    expect(nube.datos.get('p1')?.apodo).toBe('Nueva')
    expect((await repo.obtener())?.apodo).toBe('Nueva')
    expect(await repo.cantidadPendientes()).toBe(0)
  })

  it('si lo local pendiente es más nuevo, se sube y pisa a la nube', async () => {
    const nube = nubeFalsa()
    nube.datos.set('p1', perfil({ apodo: 'Vieja', actualizadoEn: '2026-12-12T10:00:00.000Z' }))
    const repo = crearRepositorioPerfiles(`u${usuario}`, nube.fuente)
    await repo.guardar(perfil({ apodo: 'Nueva', actualizadoEn: '2026-12-12T11:00:00.000Z' }))

    await repo.sincronizar()
    expect(nube.datos.get('p1')?.apodo).toBe('Nueva')
    expect((await repo.obtener())?.apodo).toBe('Nueva')
  })

  it('dos cuentas en la misma máquina no comparten datos', async () => {
    const nube = nubeFalsa()
    nube.desconectar()
    await crearRepositorioPerfiles(`a${usuario}`, nube.fuente).guardar(perfil())
    expect(await crearRepositorioPerfiles(`b${usuario}`, nube.fuente).obtener()).toBeNull()
  })
})

describe('repositorio de intentos', () => {
  const intento = (id: string) => ({
    id,
    perfilId: 'p1',
    ejercicioId: 'tb-c1',
    tema: 'to-be',
    estacion: 'practica' as const,
    aciertoPrimerIntento: true,
    intentos: 1,
    pistasUsadas: 0,
    resuelto: true,
    creadoEn: '2026-12-14T10:00:00.000Z',
  })

  it('sin internet los deja en cola y al volver los sube todos de una vez', async () => {
    const subidos: string[] = []
    let conectada = false
    const repo = crearRepositorioIntentos(`i${usuario}`, {
      async subir(lista) {
        if (!conectada) throw new Error('sin red')
        subidos.push(...lista.map((i) => i.id))
      },
    })
    await repo.registrar(intento('a'))
    await repo.registrar(intento('b'))
    expect(await repo.sincronizar()).toBe('sin-conexion')
    expect(await repo.cantidadPendientes()).toBe(2)

    conectada = true
    expect(await repo.sincronizar()).toBe('ok')
    expect(subidos.sort()).toEqual(['a', 'b'])
    expect(await repo.cantidadPendientes()).toBe(0)
  })

  it('comparte la base local con los perfiles sin pisarlos', async () => {
    const nube = nubeFalsa()
    nube.desconectar()
    const perfiles = crearRepositorioPerfiles(`c${usuario}`, nube.fuente)
    await perfiles.guardar(perfil())
    await crearRepositorioIntentos(`c${usuario}`, { subir: async () => {} }).registrar(intento('x'))
    expect(await perfiles.obtener()).toMatchObject({ apodo: 'Lu' })
  })
})

describe('actualización de la base local', () => {
  it('una base de la Etapa 2 (versión 1) pasa a la versión 2 sin perder el perfil', async () => {
    const id = `v1-${usuario}`
    const vieja = await openDB(`kidspeak-${id}`, 1, {
      upgrade(db) {
        db.createObjectStore('perfiles', { keyPath: 'id' })
        db.createObjectStore('pendientes', { keyPath: 'id' })
      },
    })
    await vieja.put('perfiles', perfil({ apodo: 'Guardada antes' }))
    vieja.close()

    const nube = nubeFalsa()
    nube.desconectar()
    expect(await crearRepositorioPerfiles(id, nube.fuente).obtener()).toMatchObject({ apodo: 'Guardada antes' })
    expect(await crearRepositorioIntentos(id, { subir: async () => {} }).cantidadPendientes()).toBe(0)
  })
})
