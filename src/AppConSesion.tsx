import { MotionConfig } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { salir } from '@/auth/acciones'
import { Button } from '@/components/ui/button'
import type { IdTema } from '@/contenido'
import { supabase } from '@/lib/supabase'
import { PantallaMision } from '@/mision/PantallaMision'
import { leerTemasHechos, marcarTemaHecho } from '@/mision/progreso'
import { perfilVacio, type DatosPerfil, type Perfil } from '@/perfil/perfil'
import { Candado } from '@/pantallas/Candado'
import { FormPerfil } from '@/pantallas/FormPerfil'
import { Inicio, type EstadoNube } from '@/pantallas/Inicio'
import { Mensaje } from '@/pantallas/Mensaje'
import { crearFuenteIntentosSupabase, crearFuenteSupabase } from '@/storage/fuenteSupabase'
import { crearRepositorioIntentos, type Intento } from '@/storage/repositorioIntentos'
import { crearRepositorioPerfiles } from '@/storage/repositorioPerfiles'

type Acceso = 'verificando' | 'si' | 'no'
type Vista = 'alumna' | 'candado' | 'adulto'

const claveMiembro = (id: string) => `kidspeak-miembro-${id}`

/** Pregunta a la base si la cuenta está en kidspeak.miembros. Sin internet, usa la última respuesta. */
async function verificarMiembro(usuarioId: string): Promise<boolean> {
  const { data, error } = await supabase.from('miembros').select('usuario_id').eq('usuario_id', usuarioId).maybeSingle()
  if (error) return localStorage.getItem(claveMiembro(usuarioId)) === 'si'
  localStorage.setItem(claveMiembro(usuarioId), data ? 'si' : 'no')
  return Boolean(data)
}

export function AppConSesion({ usuarioId }: { usuarioId: string }) {
  const repo = useMemo(() => crearRepositorioPerfiles(usuarioId, crearFuenteSupabase(supabase)), [usuarioId])
  const repoIntentos = useMemo(() => crearRepositorioIntentos(usuarioId, crearFuenteIntentosSupabase(supabase)), [usuarioId])
  const [acceso, setAcceso] = useState<Acceso>('verificando')
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined)
  const [nube, setNube] = useState<EstadoNube>('sincronizando')
  const [vista, setVista] = useState<Vista>('alumna')
  const [temaMision, setTemaMision] = useState<IdTema | null>(null)

  const sincronizar = useCallback(async () => {
    setNube('sincronizando')
    const r = await repo.sincronizar()
    const ri = await repoIntentos.sincronizar()
    setPerfil(await repo.obtener())
    const pendientes = (await repo.cantidadPendientes()) + (await repoIntentos.cantidadPendientes())
    setNube(r === 'ok' && ri === 'ok' && pendientes === 0 ? 'guardado' : 'sin-conexion')
  }, [repo, repoIntentos])

  useEffect(() => {
    let vigente = true
    verificarMiembro(usuarioId).then(async (ok) => {
      if (!vigente) return
      setAcceso(ok ? 'si' : 'no')
      if (!ok) return
      const local = await repo.obtener() // primero lo local: la app arranca aunque no haya internet
      if (vigente && local) setPerfil(local)
      await sincronizar()
    })
    const alVolver = () => void sincronizar()
    window.addEventListener('online', alVolver)
    return () => {
      vigente = false
      window.removeEventListener('online', alVolver)
    }
  }, [usuarioId, repo, sincronizar])

  // Preferencias que afectan a toda la app.
  const letraGrande = perfil?.preferencias.letraGrande ?? false
  useEffect(() => {
    document.documentElement.classList.toggle('letra-grande', letraGrande)
  }, [letraGrande])
  // Bajo estímulo: también frena las luciérnagas, la cinta de luz y las ondas (animaciones de CSS).
  const bajoEstimulo = perfil?.preferencias.bajoEstimulo ?? false
  useEffect(() => {
    document.documentElement.classList.toggle('bajo-estimulo', bajoEstimulo)
  }, [bajoEstimulo])

  const perfilId = perfil?.id
  // Lectura chica de localStorage: se hace en cada render y siempre está al día.
  const temasHechos = perfilId ? leerTemasHechos(perfilId) : []

  // Cada intento se guarda primero en la compu; después se intenta subir.
  async function registrarIntento(intento: Intento) {
    await repoIntentos.registrar(intento)
    void sincronizar()
  }

  async function guardar(datos: DatosPerfil) {
    const nuevo: Perfil = { ...datos, id: perfil?.id ?? crypto.randomUUID(), actualizadoEn: new Date().toISOString() }
    await repo.guardar(nuevo)
    setPerfil(nuevo)
    setVista('alumna')
    void sincronizar()
  }

  const contenido = (() => {
    if (acceso === 'verificando') return <Mensaje emocion="pensando" titulo="Preparando todo…" />
    if (acceso === 'no')
      return (
        <Mensaje emocion="confundida" titulo="Esta cuenta no tiene acceso a English Adventure">
          <p>Si es un error, el adulto que administra la app tiene que sumarte como miembro.</p>
          <Button variant="outline" onClick={() => void salir()}>
            Salir
          </Button>
        </Mensaje>
      )
    // El perfil se carga recién después de confirmar el acceso; sin acceso nunca llega.
    if (perfil === undefined) return <Mensaje emocion="pensando" titulo="Preparando todo…" />
    if (perfil === null || vista === 'adulto') {
      if (vista !== 'adulto') {
        // Primera vez: el perfil lo carga el adulto, así que también pasa por el candado.
        return <Candado onAbrir={() => setVista('adulto')} />
      }
      return (
        <div className="mx-auto max-w-3xl px-4 py-8 md:px-8">
          <FormPerfil
            titulo={perfil ? 'Perfil de la alumna' : 'Primero, el perfil de la alumna'}
            textoGuardar={perfil ? 'Guardar cambios' : 'Crear perfil'}
            inicial={perfil ?? perfilVacio()}
            onGuardar={guardar}
            onCancelar={perfil ? () => setVista('alumna') : undefined}
          />
          <div className="mt-10 border-t-2 border-oro-luz/25 pt-6">
            <Button variant="outline" onClick={() => void salir()}>
              Cerrar sesión en esta compu
            </Button>
          </div>
        </div>
      )
    }
    if (vista === 'candado') return <Candado onAbrir={() => setVista('adulto')} onCancelar={() => setVista('alumna')} />
    if (temaMision)
      return (
        <PantallaMision
          key={temaMision}
          perfilId={perfil.id}
          preferencias={perfil.preferencias}
          tema={temaMision}
          onIntento={(i) => void registrarIntento(i)}
          onTerminar={(t) => {
            marcarTemaHecho(perfil.id, t)
            setTemaMision(null)
          }}
          onSalir={() => setTemaMision(null)}
        />
      )
    return (
      <Inicio
        perfil={perfil}
        estadoNube={nube}
        onModoAdulto={() => setVista('candado')}
        temasHechos={temasHechos}
        onElegirTema={setTemaMision}
      />
    )
  })()

  return <MotionConfig reducedMotion={perfil?.preferencias.bajoEstimulo ? 'always' : 'user'}>{contenido}</MotionConfig>
}
