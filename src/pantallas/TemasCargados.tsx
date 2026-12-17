import { LoaderCircle, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Hoja } from '@/components/ui/hoja'
import { Tilde } from '@/components/ui/pildora'
import { clasePildora } from '@/lib/pildora'
import { cn } from '@/lib/utils'
import { NIVELES, NOMBRE_NIVEL, type Nivel } from '@/perfil/perfil'
import type { RespuestaArmar, UnidadGuardada } from '@/unidades/servicio'
import { tituloDeUnidad } from '@/unidades/titulos'

const IMG = `${import.meta.env.BASE_URL}img/`

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })

/** Qué decir si no se pudo cambiar el nivel. En todos los casos el tema queda como estaba. */
function motivoSinCambio(r: Exclude<RespuestaArmar, { estado: 'lista' }>): string {
  if (r.estado === 'tope') return 'Por hoy ya se armaron muchas tareas. Probá de nuevo mañana; el tema quedó como estaba.'
  if (r.estado === 'sin-conexion') return 'No hay conexión. Probá de nuevo cuando vuelva internet; el tema quedó como estaba.'
  if (r.estado === 'tardo') return 'Tardó demasiado y se cortó. Probá de nuevo en un rato; el tema quedó como estaba.'
  return 'No se pudieron armar ejercicios buenos con ese nivel. El tema quedó como estaba.'
}

type Props = {
  unidades: readonly UnidadGuardada[] | null
  onBorrar: (id: string) => Promise<boolean>
  onCambiarNivel: (id: string, nivel: Nivel) => Promise<RespuestaArmar>
}

// Modo adulto: lo que cargó la alumna, con el texto que se leyó de la tarea (ya sin nombres).
// Se puede borrar un tema o cambiarle el nivel: la IA vuelve a armar los ejercicios y reemplazan a los anteriores.
export function TemasCargados({ unidades, onBorrar, onCambiarNivel }: Props) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [modificando, setModificando] = useState<{ id: string; nivel: Nivel } | null>(null)
  const [armando, setArmando] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ id: string; texto: string; ok: boolean } | null>(null)
  const [error, setError] = useState('')

  async function borrar(id: string) {
    setError('')
    const ok = await onBorrar(id)
    setConfirmando(null)
    if (!ok) setError('No se pudo borrar. Revisá la conexión y probá de nuevo.')
  }

  async function cambiarNivel(id: string, nivel: Nivel) {
    setArmando(id)
    setAviso(null)
    const r = await onCambiarNivel(id, nivel)
    setArmando(null)
    if (r.estado === 'lista') {
      setModificando(null)
      setAviso({ id, ok: true, texto: `Listo: los ejercicios ahora son de nivel ${NOMBRE_NIVEL[nivel]}. La Misión vuelve a empezar.` })
    } else setAviso({ id, ok: false, texto: motivoSinCambio(r) })
  }

  return (
    <Hoja id="h-cargados" titulo="Temas cargados" dibujo={<img src={`${IMG}amigos/vichu.webp`} alt="" width={56} height={56} />}>
      {unidades === null ? (
        <p className="text-tinta-suave">Sin conexión: la lista aparece cuando vuelva internet.</p>
      ) : unidades.length === 0 ? (
        <p className="text-tinta-suave">Todavía no cargó ninguna tarea.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {unidades.map((u) => {
            const titulo = tituloDeUnidad(u)
            const edicion = modificando?.id === u.id ? modificando : null
            const ocupado = armando === u.id
            return (
              <li key={u.id} className="rounded-2xl border-2 border-linea bg-superficie p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-titulo text-lg">
                      <span lang="en">{titulo}</span> <span className="text-tinta-suave">· {NOMBRE_NIVEL[u.nivel]}</span>
                    </p>
                    <p className="text-sm text-tinta-suave">
                      {fecha(u.creadoEn)} · {u.origen === 'generado' ? 'Armado por la IA y controlado por la app' : 'Tema preparado de la app'}
                    </p>
                  </div>
                  {confirmando === u.id ? (
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirmar">
                      <span className="text-sm">¿Borrarlo?</span>
                      <Button size="sm" onClick={() => void borrar(u.id)}>
                        Sí, borrar
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setConfirmando(null)}>
                        No
                      </Button>
                    </div>
                  ) : (
                    !edicion && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setAviso(null)
                            setModificando({ id: u.id, nivel: u.nivel })
                          }}
                          aria-label={`Modificar ${titulo} del ${fecha(u.creadoEn)}`}
                        >
                          <Pencil aria-hidden />
                          Modificar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmando(u.id)}
                          aria-label={`Borrar ${titulo} del ${fecha(u.creadoEn)}`}
                        >
                          <Trash2 aria-hidden />
                          Borrar
                        </Button>
                      </div>
                    )
                  )}
                </div>

                {edicion && (
                  <fieldset className="mt-4 rounded-xl bg-papel p-3" disabled={ocupado}>
                    <legend className="sr-only">Nivel de los ejercicios de {titulo}</legend>
                    <p className="mb-2 font-titulo text-bosque" aria-hidden>
                      Nivel de los ejercicios
                    </p>
                    <div className="flex flex-wrap gap-1.5 sm:gap-2">
                      {NIVELES.map((n) => {
                        const elegido = edicion.nivel === n
                        const [nombre, examen] = NOMBRE_NIVEL[n].split(' (')
                        return (
                          <label key={n} className={cn(clasePildora(elegido), 'gap-1 px-3 text-sm sm:gap-2 sm:px-4 sm:text-base')}>
                            <input
                              type="radio"
                              name={`nivel-${u.id}`}
                              className="sr-only"
                              checked={elegido}
                              onChange={() => setModificando({ id: u.id, nivel: n })}
                            />
                            <Tilde visible={elegido} />
                            {nombre}
                            <span className="hidden text-sm font-normal text-tinta-suave sm:inline">{examen?.replace(')', '')}</span>
                          </label>
                        )
                      })}
                    </div>
                    <p className="mt-3 text-sm text-tinta-suave">
                      La IA vuelve a armar los ejercicios y reemplazan a los de ahora. Tarda cerca de un minuto y cuenta como una carga del día.
                      {u.origen === 'preparado' && ' Como los del tema preparado son fijos, quedan armados por la IA.'}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button size="sm" disabled={ocupado || edicion.nivel === u.nivel} onClick={() => void cambiarNivel(u.id, edicion.nivel)}>
                        {ocupado && <LoaderCircle aria-hidden className="animate-spin" />}
                        {ocupado ? 'Armando los ejercicios…' : 'Armar con este nivel'}
                      </Button>
                      <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setModificando(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </fieldset>
                )}

                {aviso?.id === u.id && (
                  <p
                    role={aviso.ok ? 'status' : 'alert'}
                    className={cn('mt-3 rounded-xl px-3 py-2', aviso.ok ? 'bg-turquesa-claro' : 'bg-amarillo-claro')}
                  >
                    {aviso.texto}
                  </p>
                )}

                {u.textoExtraido && (
                  <details className="mt-2">
                    <summary className="cursor-pointer font-titulo text-bosque">Ver lo que se leyó de la tarea</summary>
                    <p className="mt-2 whitespace-pre-wrap text-sm">{u.textoExtraido}</p>
                  </details>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-amarillo-claro px-3 py-2">
          {error}
        </p>
      )}
    </Hoja>
  )
}
