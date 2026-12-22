import { MotionConfig } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BotonActualizar } from '@/version/BotonActualizar'
import { useVersionNueva } from '@/version/version'
import { salir } from '@/auth/acciones'
import {
  anotar,
  anotarPronunciacion,
  EJERCICIOS_SIN_RELOJ,
  elegirEjercicios,
  leCostoEjercicio,
  PARA_DECIR,
  TEMA_PRONUNCIACION,
  tocanHoy,
  type ItemCuaderno,
} from '@/cuaderno/cuaderno'
import { PantallaCuaderno } from '@/cuaderno/PantallaCuaderno'
import { INTENTOS_EXTRA, TEMAS, type EjercicioDeUnidad } from '@/contenido'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { PantallaMision } from '@/mision/PantallaMision'
import {
  armarMision,
  armarMisionDeUnidad,
  BANCO_PREPARADO,
  claveDeVuelta,
  conExtra,
  conVuelta,
  esTemaPreparado,
  type Banco,
  type Mision,
} from '@/mision/mision'
import { PantallaJuegos, type TemaParaJugar } from '@/juegos/PantallaJuegos'
import { anotarVuelta, desmarcarTemaHecho, leerTemasHechos, marcarTemaHecho } from '@/mision/progreso'
import { perfilVacio, type DatosPerfil, type Perfil } from '@/perfil/perfil'
import { Candado } from '@/pantallas/Candado'
import { CargarTarea } from '@/pantallas/CargarTarea'
import { ComoFunciona } from '@/pantallas/ComoFunciona'
import { PantallaPronunciacion } from '@/pronunciacion/PantallaPronunciacion'
import { claveDeFrase, practicaDelCuaderno } from '@/pronunciacion/practicas'
import { AvisoSinSaldo } from '@/pantallas/AvisoSinSaldo'
import { anotarSaldo, leerSinSaldo } from '@/unidades/sinSaldo'
import { TemasCargados } from '@/pantallas/TemasCargados'
import { nombreEsDeUnidad, tituloDeUnidad } from '@/unidades/titulos'
import { FormPerfil } from '@/pantallas/FormPerfil'
import { Inicio, type EstadoNube } from '@/pantallas/Inicio'
import { Mensaje } from '@/pantallas/Mensaje'
import { anotarQueSirvio, ayudaPreferida, type AyudaQueSirve } from '@/katy/ayudasQueSirven'
import { ContextoKaty, type ServicioKaty } from '@/katy/contextoKaty'
import { arrancar } from '@/auth/arranque'
import { crearPedirAyudaNueva } from '@/katy/servicioAyuda'
import {
  crearFuenteAyudasSupabase,
  crearFuenteCuadernoSupabase,
  crearFuenteDiasSupabase,
  crearFuenteIntentosSupabase,
  crearFuenteStickersSupabase,
  crearFuenteSupabase,
} from '@/storage/fuenteSupabase'
import { Album } from '@/stickers/Album'
import type { Logro } from '@/stickers/catalogo'
import { ContextoLogros, type ServicioLogros } from '@/stickers/contextoLogros'
import { Festejo } from '@/stickers/Festejo'
import { anotarDia, ganar, type DiaPracticado, type StickerGanado } from '@/stickers/logros'
import { crearRepositorioSincronizado } from '@/storage/repositorioSincronizado'
import { crearRepositorioCuaderno } from '@/storage/repositorioCuaderno'
import { crearRepositorioIntentos, type Intento } from '@/storage/repositorioIntentos'
import { crearRepositorioPerfiles } from '@/storage/repositorioPerfiles'
import { extraDe, faltaPedir, type ExtraGuardado } from '@/unidades/extra'
import type { TrabalenguasDelTema } from '@/unidades/trabalenguas'
import { crearServicioUnidades, type ServicioUnidades, type UnidadGuardada } from '@/unidades/servicio'

type Acceso = 'verificando' | 'si' | 'no'
type Vista = 'alumna' | 'candado' | 'adulto' | 'cargar' | 'cuaderno' | 'como-funciona' | 'pronunciar' | 'album' | 'juegos'

const claveMiembro = (id: string) => `kidspeak-miembro-${id}`

/** Pregunta a la base si la cuenta está en kidspeak.miembros. Sin internet, usa la última respuesta. */
async function verificarMiembro(usuarioId: string): Promise<boolean> {
  const { data, error } = await supabase.from('miembros').select('usuario_id').eq('usuario_id', usuarioId).maybeSingle()
  if (error) return localStorage.getItem(claveMiembro(usuarioId)) === 'si'
  localStorage.setItem(claveMiembro(usuarioId), data ? 'si' : 'no')
  return Boolean(data)
}

/** Lo que la app sabe armar en una Misión: una unidad generada o un tema preparado. */
/** Lo que contestó el servidor, guardado en esta compu; sin conexión, la última copia (null si no hay). */
async function conCopia<T>(clave: string, pedido: Promise<T[] | null>): Promise<T[] | null> {
  const lista = await pedido
  if (lista) {
    localStorage.setItem(clave, JSON.stringify(lista))
    return lista
  }
  try {
    const guardada: unknown = JSON.parse(localStorage.getItem(clave) ?? 'null')
    return Array.isArray(guardada) ? (guardada as T[]) : null
  } catch {
    return null
  }
}

function misionDe(u: Pick<UnidadGuardada, 'tema' | 'unidad'>): Mision | null {
  if (u.unidad) return armarMisionDeUnidad(u.unidad)
  return esTemaPreparado(u.tema) ? armarMision(u.tema) : null
}

export function AppConSesion({ usuarioId, servicioUnidades }: { usuarioId: string; servicioUnidades?: ServicioUnidades }) {
  const unidadesSrv = useMemo(() => servicioUnidades ?? crearServicioUnidades(supabase), [servicioUnidades])
  const [sinSaldo, setSinSaldo] = useState(leerSinSaldo)
  const repo = useMemo(() => crearRepositorioPerfiles(usuarioId, crearFuenteSupabase(supabase)), [usuarioId])
  const repoIntentos = useMemo(() => crearRepositorioIntentos(usuarioId, crearFuenteIntentosSupabase(supabase)), [usuarioId])
  const repoCuaderno = useMemo(() => crearRepositorioCuaderno(usuarioId, crearFuenteCuadernoSupabase(supabase)), [usuarioId])
  const repoAyudas = useMemo(
    () => crearRepositorioSincronizado(usuarioId, crearFuenteAyudasSupabase(supabase), 'ayudas', 'ayudasPendientes'),
    [usuarioId],
  )
  const repoStickers = useMemo(
    () => crearRepositorioSincronizado(usuarioId, crearFuenteStickersSupabase(supabase), 'stickers', 'stickersPendientes'),
    [usuarioId],
  )
  const repoDias = useMemo(() => crearRepositorioSincronizado(usuarioId, crearFuenteDiasSupabase(supabase), 'dias', 'diasPendientes'), [usuarioId])
  /** Stickers ganados y días practicados del perfil. Las referencias están siempre al día, aunque dos logros lleguen juntos. */
  const [stickers, setStickers] = useState<StickerGanado[]>([])
  const [dias, setDias] = useState<DiaPracticado[]>([])
  const stickersAlDia = useRef<StickerGanado[]>([])
  const diasAlDia = useRef<DiaPracticado[]>([])
  /** Los stickers recién ganados que todavía no se festejaron, en orden. */
  const [festejos, setFestejos] = useState<string[]>([])
  const [acceso, setAcceso] = useState<Acceso>('verificando')
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined)
  const [nube, setNube] = useState<EstadoNube>('sincronizando')
  const [vista, setVista] = useState<Vista>('alumna')
  const versionNueva = useVersionNueva()
  const [mision, setMision] = useState<{ clave: string; mision: Mision } | null>(null)
  /** null mientras no hay conexión (y nada guardado). */
  const [unidades, setUnidades] = useState<UnidadGuardada[] | null>(null)
  /** Ejercicios y preguntas nuevos para repasar los temas terminados. null hasta saber qué hay. */
  const [extras, setExtras] = useState<ExtraGuardado[] | null>(null)
  /** Los temas que ya se pidieron desde que se abrió la app: si uno falla, no se insiste. */
  const extrasPedidos = useRef(new Set<string>())
  /** Los trabalenguas que escribió la IA para cada tema. null hasta saber qué hay. */
  const [trabalenguas, setTrabalenguas] = useState<TrabalenguasDelTema[] | null>(null)
  /** De qué temas se están escribiendo, y cuáles ya se pidieron desde que se abrió la app. */
  const [escribiendo, setEscribiendo] = useState<string[]>([])
  const trabalenguasPedidos = useRef(new Set<string>())
  /** "Mi cuaderno de repaso" del perfil: la copia de la compu, al día después de sincronizar. */
  const [cuaderno, setCuaderno] = useState<ItemCuaderno[]>([])
  /** Qué ayudas de Katy le sirvieron al perfil, para usarlas primero. */
  const [ayudas, setAyudas] = useState<AyudaQueSirve[]>([])
  /** El entrenamiento en curso: se arma al abrirlo y no cambia mientras dura. */
  const [entrenamiento, setEntrenamiento] = useState<{
    ejercicios: EjercicioDeUnidad[]
    paraDecir: ItemCuaderno[]
    pendientes: ItemCuaderno[]
    banco: Banco
  } | null>(null)

  const sincronizar = useCallback(async () => {
    setNube('sincronizando')
    const r = await repo.sincronizar()
    const ri = await repoIntentos.sincronizar()
    const rc = await repoCuaderno.sincronizar()
    const ra = await repoAyudas.sincronizar()
    const rs = await repoStickers.sincronizar()
    const rd = await repoDias.sincronizar()
    const p = await repo.obtener()
    setPerfil(p)
    if (p) {
      setCuaderno(await repoCuaderno.obtener(p.id))
      setAyudas(await repoAyudas.obtener(p.id))
      setStickers((stickersAlDia.current = await repoStickers.obtener(p.id)))
      setDias((diasAlDia.current = await repoDias.obtener(p.id)))
    }
    const pendientes =
      (await repo.cantidadPendientes()) +
      (await repoIntentos.cantidadPendientes()) +
      (await repoCuaderno.cantidadPendientes()) +
      (await repoAyudas.cantidadPendientes()) +
      (await repoStickers.cantidadPendientes()) +
      (await repoDias.cantidadPendientes())
    const todoOk = [r, ri, rc, ra, rs, rd].every((x) => x === 'ok')
    setNube(todoOk && pendientes === 0 ? 'guardado' : 'sin-conexion')
  }, [repo, repoIntentos, repoCuaderno, repoAyudas, repoStickers, repoDias])

  useEffect(() => {
    let vigente = true
    void arrancar({
      recordado: localStorage.getItem(claveMiembro(usuarioId)) === 'si',
      verificar: () => verificarMiembro(usuarioId),
      async abrir() {
        setAcceso('si')
        const local = await repo.obtener() // primero lo local: la app arranca aunque no haya internet
        if (vigente && local) {
          setPerfil(local)
          setCuaderno(await repoCuaderno.obtener(local.id))
          setAyudas(await repoAyudas.obtener(local.id))
          setStickers((stickersAlDia.current = await repoStickers.obtener(local.id)))
          setDias((diasAlDia.current = await repoDias.obtener(local.id)))
        }
      },
      negar: () => setAcceso('no'),
      sincronizar,
      vigente: () => vigente,
    })
    const alVolver = () => void sincronizar()
    window.addEventListener('online', alVolver)
    return () => {
      vigente = false
      window.removeEventListener('online', alVolver)
    }
  }, [usuarioId, repo, repoCuaderno, repoAyudas, repoStickers, repoDias, sincronizar])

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

  // Temas cargados: de la nube; sin conexión, la última lista que se vio en esta compu.
  const leerUnidades = useCallback(
    async (id: string): Promise<UnidadGuardada[] | null> => {
      const clave = `ea-unidades-${id}`
      const lista = await unidadesSrv.listar(id)
      if (lista) {
        localStorage.setItem(clave, JSON.stringify(lista))
        return lista
      }
      try {
        const guardada: unknown = JSON.parse(localStorage.getItem(clave) ?? 'null')
        return Array.isArray(guardada) ? (guardada as UnidadGuardada[]) : null
      } catch {
        return null
      }
    },
    [unidadesSrv],
  )
  // Lo mismo con el material extra. Sin conexión y sin copia queda null: no se sabe qué hay, así que no se pide nada.
  const leerExtras = useCallback((id: string) => conCopia(`ea-extras-${id}`, unidadesSrv.listarExtras(id)), [unidadesSrv])
  const leerTrabalenguas = useCallback((id: string) => conCopia(`ea-trabalenguas-${id}`, unidadesSrv.listarTrabalenguas(id)), [unidadesSrv])
  const cargarUnidades = async (id: string) => {
    const [lista, nuevos] = await Promise.all([leerUnidades(id), leerExtras(id)])
    setUnidades(lista)
    setExtras(nuevos)
  }
  useEffect(() => {
    if (!perfilId) return
    let vigente = true
    void leerUnidades(perfilId).then((lista) => vigente && setUnidades(lista))
    void leerExtras(perfilId).then((lista) => vigente && setExtras(lista))
    void leerTrabalenguas(perfilId).then((lista) => vigente && setTrabalenguas(lista))
    return () => {
      vigente = false
    }
  }, [perfilId, leerUnidades, leerExtras, leerTrabalenguas])

  function abrirMision(m: Mision | null, clave: string) {
    if (!m) return
    // Repasar un tema terminado trae otra vuelta de ejercicios y de preguntas.
    const repasa = perfilId && leerTemasHechos(perfilId).includes(m.tema.id)
    setMision({ clave, mision: repasa ? conVuelta(m, anotarVuelta(perfilId, claveDeVuelta(m))) : m })
    setVista('alumna')
  }

  /** Abre un tema del inicio. Si ya lo terminó y todavía no tiene material nuevo, se pide por detrás para la próxima vez. */
  function elegirTema(m: Mision | null, clave: string, unidad?: UnidadGuardada) {
    if (!m || !perfilId) return
    const extra = extraDe(extras ?? [], m.tema.id, unidad)
    abrirMision(conExtra(m, extra), clave)
    if (!extras || !leerTemasHechos(perfilId).includes(m.tema.id) || !faltaPedir(extra, Boolean(m.cuento))) return
    const pedido = unidad?.unidad ? unidad.id : m.tema.id
    if (extrasPedidos.current.has(pedido)) return
    extrasPedidos.current.add(pedido)
    void unidadesSrv.pedirExtra(perfilId, m, unidad).then(async (r) => {
      anotarSaldo(r)
      setSinSaldo(leerSinSaldo())
      if (r.estado === 'listo') setExtras(await leerExtras(perfilId))
    })
  }

  /** La primera vez que practica un tema en voz alta, se piden sus trabalenguas por detrás. */
  function pedirTrabalenguasDe(tema: Mision['tema'] | undefined) {
    const hay = trabalenguas?.find((t) => t.tema === tema?.id)
    if (!tema || !perfilId || !trabalenguas || trabalenguasPedidos.current.has(tema.id)) return
    if (hay && (hay.contenido.length > 0 || hay.intentos >= INTENTOS_EXTRA)) return
    trabalenguasPedidos.current.add(tema.id)
    setEscribiendo((antes) => [...antes, tema.id])
    void unidadesSrv.pedirTrabalenguas(perfilId, tema).then(async (r) => {
      anotarSaldo(r)
      setSinSaldo(leerSinSaldo())
      if (r.estado === 'listo') setTrabalenguas(await leerTrabalenguas(perfilId))
      setEscribiendo((antes) => antes.filter((t) => t !== tema.id))
    })
  }
  // Lectura chica de localStorage: se hace en cada render y siempre está al día.
  const temasHechos = perfilId ? leerTemasHechos(perfilId) : []

  /** Todo lo que se puede practicar: lo preparado y lo de las tareas cargadas. */
  function bancoCompleto(): Banco {
    const generadas = (unidades ?? []).flatMap((u) => (u.unidad ? [u.unidad] : []))
    return {
      ejercicios: [...BANCO_PREPARADO.ejercicios, ...generadas.flatMap((u) => u.ejercicios), ...(extras ?? []).flatMap((x) => x.material.ejercicios)],
      estrategias: [...BANCO_PREPARADO.estrategias, ...generadas.flatMap((u) => u.estrategias)],
      // Primero los de sus tareas: si el tema también está preparado, manda la explicación de la tarea.
      temas: [...generadas.map((u) => u.tema), ...BANCO_PREPARADO.temas],
    }
  }

  function abrirCuaderno() {
    const pendientes = tocanHoy(cuaderno)
    const banco = bancoCompleto()
    const paraDecir = pendientes.filter((i) => i.tema === TEMA_PRONUNCIACION && practicaDelCuaderno(i.clave, i.ultimoEjercicio)).slice(0, PARA_DECIR)
    const maximo = perfil?.preferencias.relojRepaso ? Infinity : EJERCICIOS_SIN_RELOJ - paraDecir.length
    setEntrenamiento({ paraDecir, ejercicios: elegirEjercicios(pendientes, banco.ejercicios, maximo), pendientes, banco })
    setVista('cuaderno')
  }

  // Las tareas cargadas, una por tema.
  const misTemas = (unidades ?? [])
    .filter((u, i, lista) => lista.findIndex((x) => x.tema === u.tema) === i && misionDe(u))
    .map((u) => ({ id: u.id, tema: u.tema, titulo: tituloDeUnidad(u), nombreEs: nombreEsDeUnidad(u) }))

  /** Con qué se juega y qué se dice en voz alta: los temas de sus tareas (con todo lo cargado de cada uno) y los fijos. */
  const temasParaPracticar = (): TemaParaJugar[] => {
    return [
      ...misTemas.map((m) => ({
        clave: m.id,
        titulo: m.titulo,
        nombreEs: m.nombreEs,
        deTarea: true,
        misiones: [
          ...(unidades ?? []).flatMap((u) =>
            u.tema === m.tema && u.unidad ? [conExtra(armarMisionDeUnidad(u.unidad), extraDe(extras ?? [], u.tema, u))] : [],
          ),
          ...(esTemaPreparado(m.tema) ? [conExtra(armarMision(m.tema), extraDe(extras ?? [], m.tema))] : []),
        ],
      })),
      ...TEMAS.filter((t) => !misTemas.some((m) => m.tema === t.id)).map((t) => ({
        clave: t.id,
        titulo: t.titulo,
        nombreEs: t.nombreEs,
        misiones: [conExtra(armarMision(t.id), extraDe(extras ?? [], t.id))],
      })),
    ]
  }

  // Katy adaptativa: recuerda qué ayuda le sirvió (en la compu primero) y pide ayudas nuevas al servidor.
  const pedirAyudaNueva = useMemo(() => crearPedirAyudaNueva(supabase), [])
  const servicioKaty: ServicioKaty = {
    preferida: (tema, tipoError) => ayudaPreferida(ayudas, tema, tipoError),
    anotarQueSirvio(tema, tipoError, escalon) {
      if (!perfil) return
      const cambio = anotarQueSirvio(ayudas, perfil.id, tema, tipoError, escalon)
      setAyudas((antes) => [...antes.filter((a) => a.id !== cambio.id), cambio])
      void repoAyudas.guardar([cambio]).then(() => sincronizar())
    },
    pedirAyudaNueva,
  }

  // Stickers: el código decide si un logro da un sticker nuevo; se guarda en la compu primero y se festeja.
  function lograr(logro: Logro) {
    if (!perfil) return
    const nuevos = ganar(logro, stickersAlDia.current, perfil.id, { diasPracticados: diasAlDia.current.length })
    if (nuevos.length === 0) return
    setStickers((stickersAlDia.current = [...stickersAlDia.current, ...nuevos]))
    setFestejos((antes) => [...antes, ...nuevos.map((n) => n.sticker)])
    void repoStickers.guardar(nuevos).then(() => sincronizar())
  }
  const servicioLogros: ServicioLogros = {
    lograr,
    practicar() {
      if (!perfil) return
      const hoy = anotarDia(diasAlDia.current, perfil.id)
      if (!hoy) return
      setDias((diasAlDia.current = [...diasAlDia.current, hoy]))
      void repoDias.guardar([hoy]).then(() => sincronizar())
      lograr('dias')
    },
  }

  /** Guarda en el cuaderno (en la compu primero) y lo deja al día en pantalla. */
  async function guardarEnCuaderno(cambios: ItemCuaderno[]) {
    if (cambios.length === 0) return
    await repoCuaderno.guardar(cambios)
    setCuaderno((antes) => [...antes.filter((i) => !cambios.some((c) => c.id === i.id)), ...cambios])
  }

  // Cada intento se guarda primero en la compu; después se intenta subir. Si le costó, va al cuaderno.
  async function registrarIntento(intento: Intento, ejercicio: EjercicioDeUnidad) {
    await repoIntentos.registrar(intento)
    if (leCostoEjercicio(intento)) await guardarEnCuaderno(anotar(cuaderno, ejercicio, intento.perfilId))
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
        <main className="mx-auto max-w-3xl px-4 py-8 md:px-8">
          {/* Primero que nada: es lo que el adulto vino a resolver. */}
          {sinSaldo && (
            <div className="mb-8">
              <AvisoSinSaldo desde={sinSaldo} />
            </div>
          )}
          <FormPerfil
            titulo={perfil ? 'Perfil de la alumna' : 'Primero, el perfil de la alumna'}
            textoGuardar={perfil ? 'Guardar cambios' : 'Crear perfil'}
            inicial={perfil ?? perfilVacio()}
            onGuardar={guardar}
            onCancelar={perfil ? () => setVista('alumna') : undefined}
          />
          {perfil && (
            <div className="mt-8">
              <TemasCargados
                unidades={unidades}
                onBorrar={async (id) => {
                  const ok = await unidadesSrv.borrar(id)
                  if (ok) await cargarUnidades(perfil.id)
                  return ok
                }}
                onCambiarNivel={async (id, nivel) => {
                  const r = await unidadesSrv.cambiarNivel(id, nivel)
                  anotarSaldo(r)
                  setSinSaldo(leerSinSaldo())
                  if (r.estado === 'lista') {
                    desmarcarTemaHecho(perfil.id, r.tema)
                    // El servidor borró su material extra: cuando lo termine de nuevo, se puede volver a pedir.
                    extrasPedidos.current.delete(id)
                    await cargarUnidades(perfil.id)
                  }
                  return r
                }}
              />
            </div>
          )}
          <div className="mt-10 border-t-2 border-oro-luz/25 pt-6">
            <Button variant="outline" onClick={() => void salir()}>
              Cerrar sesión en esta compu
            </Button>
          </div>
        </main>
      )
    }
    if (vista === 'candado') return <Candado onAbrir={() => setVista('adulto')} onCancelar={() => setVista('alumna')} />
    if (mision)
      return (
        <PantallaMision
          key={mision.clave}
          perfilId={perfil.id}
          preferencias={perfil.preferencias}
          inicial={mision.mision}
          terminada={temasHechos.includes(mision.mision.tema.id)}
          onIntento={(i, e) => void registrarIntento(i, e)}
          onTerminar={(t) => {
            // Rehacer un tema ya terminado no da otro sticker de Misión.
            const primeraVez = !temasHechos.includes(t)
            marcarTemaHecho(perfil.id, t)
            setMision(null)
            if (primeraVez) lograr('mision')
          }}
          onSalir={() => setMision(null)}
        />
      )
    if (vista === 'cuaderno' && entrenamiento)
      return (
        <PantallaCuaderno
          preferencias={perfil.preferencias}
          {...entrenamiento}
          onRepasado={(cambios) => {
            void guardarEnCuaderno(cambios).then(() => sincronizar())
          }}
          onSalir={() => {
            setEntrenamiento(null)
            setVista('alumna')
          }}
        />
      )
    if (vista === 'pronunciar')
      return (
        <PantallaPronunciacion
          perfilId={perfil.id}
          paraDecir={temasParaPracticar()}
          trabalenguas={trabalenguas ?? []}
          escribiendo={escribiendo}
          onPracticarTema={(t) => pedirTrabalenguasDe(t.misiones[0]?.tema)}
          preferencias={perfil.preferencias}
          temas={[...temasHechos, ...(unidades ?? []).map((u) => u.tema)]}
          onCosto={(practica, frase) => {
            void guardarEnCuaderno([anotarPronunciacion(claveDeFrase(practica, frase), practica.id, perfil.id)]).then(() => sincronizar())
          }}
          onSalir={() => setVista('alumna')}
        />
      )
    if (vista === 'como-funciona') return <ComoFunciona preferencias={perfil.preferencias} onVolver={() => setVista('alumna')} />
    if (vista === 'cargar')
      return (
        <CargarTarea
          perfilId={perfil.id}
          nivelLectura={perfil.niveles.leer}
          armar={async (carga, alTerminarLaTeoria) => {
            const r = await unidadesSrv.armar(carga, alTerminarLaTeoria)
            anotarSaldo(r)
            setSinSaldo(leerSinSaldo())
            return r
          }}
          onLista={(u) => {
            lograr('primera-tarea')
            void cargarUnidades(perfil.id)
            abrirMision(misionDe(u), u.unidadId)
          }}
          onElegirPreparado={(t) => abrirMision(armarMision(t), t)}
          onVolver={() => setVista('alumna')}
        />
      )
    if (vista === 'album')
      return (
        <Album
          ganados={stickers.map((s) => s.sticker)}
          diasPracticados={dias.length}
          preferencias={perfil.preferencias}
          onVolver={() => setVista('alumna')}
        />
      )
    // Un tema por cada uno cargado (el más nuevo), para que no se repitan en el inicio.
    if (vista === 'juegos') {
      const temas = temasParaPracticar()
      return <PantallaJuegos perfilId={perfil.id} temas={temas} preferencias={perfil.preferencias} onSalir={() => setVista('alumna')} />
    }
    return (
      <Inicio
        perfil={perfil}
        estadoNube={nube}
        onModoAdulto={() => setVista('candado')}
        onComoFunciona={() => setVista('como-funciona')}
        temasHechos={temasHechos}
        onElegirTema={(t) => elegirTema(armarMision(t), t)}
        misTemas={misTemas}
        onElegirMiTema={(id) => {
          const u = unidades?.find((x) => x.id === id)
          if (u) elegirTema(misionDe(u), u.id, u)
        }}
        onCargarTarea={() => setVista('cargar')}
        paraRepasarHoy={cuaderno.some((i) => !i.aprendido) ? tocanHoy(cuaderno).length : null}
        onRepasar={abrirCuaderno}
        onPronunciar={() => setVista('pronunciar')}
        onJugar={() => setVista('juegos')}
        stickersGanados={stickers.length}
        onAlbum={() => setVista('album')}
      />
    )
  })()

  // El aviso de versión nueva solo en el inicio y en el modo adulto: nunca en medio de una Misión, un repaso o una carga.
  const puedeActualizar =
    !mision && (vista === 'alumna' || vista === 'adulto' || vista === 'como-funciona' || vista === 'album' || vista === 'juegos')

  return (
    <MotionConfig reducedMotion={perfil?.preferencias.bajoEstimulo ? 'always' : 'user'}>
      <ContextoKaty.Provider value={servicioKaty}>
        <ContextoLogros.Provider value={servicioLogros}>{contenido}</ContextoLogros.Provider>
      </ContextoKaty.Provider>
      {festejos.length > 0 && perfil && (
        <Festejo
          key={festejos[0]}
          sticker={festejos[0]}
          quedan={festejos.length - 1}
          preferencias={perfil.preferencias}
          onPegar={() => setFestejos((antes) => antes.slice(1))}
        />
      )}
      {versionNueva && puedeActualizar && <BotonActualizar />}
    </MotionConfig>
  )
}
