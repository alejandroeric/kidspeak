import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Hoja } from '@/components/ui/hoja'
import { NOMBRE_NIVEL } from '@/perfil/perfil'
import type { UnidadGuardada } from '@/unidades/servicio'
import { tituloDeUnidad } from '@/unidades/titulos'

const IMG = `${import.meta.env.BASE_URL}img/`

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })

// Modo adulto: lo que cargó la alumna, con el texto que se leyó de la tarea (ya sin nombres).
export function TemasCargados({ unidades, onBorrar }: { unidades: readonly UnidadGuardada[] | null; onBorrar: (id: string) => Promise<boolean> }) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function borrar(id: string) {
    setError('')
    const ok = await onBorrar(id)
    setConfirmando(null)
    if (!ok) setError('No se pudo borrar. Revisá la conexión y probá de nuevo.')
  }

  return (
    <Hoja id="h-cargados" titulo="Temas cargados" dibujo={<img src={`${IMG}amigos/vichu.webp`} alt="" width={56} height={56} />}>
      {unidades === null ? (
        <p className="text-tinta-suave">Sin conexión: la lista aparece cuando vuelva internet.</p>
      ) : unidades.length === 0 ? (
        <p className="text-tinta-suave">Todavía no cargó ninguna tarea.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {unidades.map((u) => (
            <li key={u.id} className="rounded-2xl border-2 border-linea bg-superficie p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-titulo text-lg">
                    <span lang="en">{tituloDeUnidad(u)}</span> <span className="text-tinta-suave">· {NOMBRE_NIVEL[u.nivel]}</span>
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
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmando(u.id)}
                    aria-label={`Borrar ${tituloDeUnidad(u)} del ${fecha(u.creadoEn)}`}
                  >
                    <Trash2 aria-hidden />
                    Borrar
                  </Button>
                )}
              </div>
              {u.textoExtraido && (
                <details className="mt-2">
                  <summary className="cursor-pointer font-titulo text-bosque">Ver lo que se leyó de la tarea</summary>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{u.textoExtraido}</p>
                </details>
              )}
            </li>
          ))}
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
