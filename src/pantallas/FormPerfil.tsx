import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Campo, claseControl } from '@/components/ui/campo'
import { cn } from '@/lib/utils'
import type { IdiomaKaty } from '@/voz/catalogo'
import {
  calcularEdad,
  HABILIDADES,
  INTERESES,
  NIVELES,
  NOMBRE_NIVEL,
  validarPerfil,
  type DatosPerfil,
  type ErroresPerfil,
  type Habilidad,
  type Nivel,
} from '@/perfil/perfil'

const NOMBRE_HABILIDAD: Record<Habilidad, string> = {
  escuchar: 'Escuchar',
  hablar: 'Hablar',
  leer: 'Leer',
  escribir: 'Escribir',
}

type Props = {
  inicial: DatosPerfil
  titulo: string
  textoGuardar: string
  onGuardar: (datos: DatosPerfil) => Promise<void> | void
  onCancelar?: () => void
}

export function FormPerfil({ inicial, titulo, textoGuardar, onGuardar, onCancelar }: Props) {
  const [datos, setDatos] = useState<DatosPerfil>(inicial)
  const [errores, setErrores] = useState<ErroresPerfil>({})
  const [guardando, setGuardando] = useState(false)
  const formulario = useRef<HTMLFormElement>(null)

  const cambiar = <K extends keyof DatosPerfil>(clave: K, valor: DatosPerfil[K]) => setDatos((d) => ({ ...d, [clave]: valor }))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const encontrados = validarPerfil(datos)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) {
      // Llevar el foco al primer campo con problema.
      requestAnimationFrame(() => formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setGuardando(true)
    try {
      await onGuardar({ ...datos, apodo: datos.apodo.trim() })
    } finally {
      setGuardando(false)
    }
  }

  const edad = /^\d{4}-\d{2}-\d{2}$/.test(datos.fechaNacimiento) ? calcularEdad(datos.fechaNacimiento) : null

  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="flex flex-col gap-8">
      <h1 className="text-3xl">{titulo}</h1>

      <fieldset className="grid gap-5 rounded-2xl border-2 border-linea bg-superficie p-5 md:grid-cols-2 md:p-6">
        <legend className="px-2 font-titulo text-lg text-indigo">Sobre la alumna</legend>
        <Campo id="apodo" etiqueta="Apodo" ayuda="Es lo que ve en pantalla. No se manda a la IA." error={errores.apodo}>
          {(p) => <input {...p} value={datos.apodo} maxLength={30} onChange={(e) => cambiar('apodo', e.target.value)} className={claseControl} />}
        </Campo>
        <Campo
          id="fecha"
          etiqueta="Fecha de nacimiento"
          ayuda={edad !== null && edad >= 0 ? `Tiene ${edad} años.` : 'La edad la calcula la app.'}
          error={errores.fechaNacimiento}
        >
          {(p) => (
            <input {...p} type="date" value={datos.fechaNacimiento} onChange={(e) => cambiar('fechaNacimiento', e.target.value)} className={claseControl} />
          )}
        </Campo>
        <Campo id="grado" etiqueta="Grado" error={errores.grado}>
          {(p) => (
            <select {...p} value={datos.grado} onChange={(e) => cambiar('grado', Number(e.target.value))} className={claseControl}>
              {[1, 2, 3, 4, 5, 6, 7].map((g) => (
                <option key={g} value={g}>
                  {g}.º grado
                </option>
              ))}
            </select>
          )}
        </Campo>
      </fieldset>

      <fieldset className="grid gap-5 rounded-2xl border-2 border-linea bg-superficie p-5 md:grid-cols-2 md:p-6">
        <legend className="px-2 font-titulo text-lg text-indigo">Nivel de inglés por habilidad</legend>
        <p className="text-sm text-tinta-suave md:col-span-2">
          Elegí el punto de partida. Después la app lo ajusta sola según cómo le va. Si no sabés, dejá "Inicial".
        </p>
        {HABILIDADES.map((h) => (
          <Campo key={h} id={`nivel-${h}`} etiqueta={NOMBRE_HABILIDAD[h]}>
            {(p) => (
              <select
                {...p}
                value={datos.niveles[h]}
                onChange={(e) => cambiar('niveles', { ...datos.niveles, [h]: e.target.value as Nivel })}
                className={claseControl}
              >
                {NIVELES.map((n) => (
                  <option key={n} value={n}>
                    {NOMBRE_NIVEL[n]}
                  </option>
                ))}
              </select>
            )}
          </Campo>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded-2xl border-2 border-linea bg-superficie p-5 md:p-6">
        <legend className="px-2 font-titulo text-lg text-indigo">Intereses</legend>
        <p className="text-sm text-tinta-suave">Se usan para que los ejemplos le resulten cercanos.</p>
        <div className="flex flex-wrap gap-2">
          {INTERESES.map((interes) => {
            const elegido = datos.intereses.includes(interes)
            return (
              <label
                key={interes}
                className={cn(
                  'flex h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-4 font-titulo capitalize has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo',
                  elegido ? 'border-tinta bg-turquesa-claro' : 'border-linea bg-papel',
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={elegido}
                  onChange={() =>
                    cambiar('intereses', elegido ? datos.intereses.filter((i) => i !== interes) : [...datos.intereses, interes])
                  }
                />
                {interes}
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="grid gap-5 rounded-2xl border-2 border-linea bg-superficie p-5 md:grid-cols-2 md:p-6">
        <legend className="px-2 font-titulo text-lg text-indigo">Preferencias</legend>
        <Campo id="idiomaKaty" etiqueta="Katy habla en" ayuda="Con las dos, dice cada frase primero en inglés y después en castellano.">
          {(p) => (
            <select
              {...p}
              value={datos.preferencias.idiomaKaty}
              onChange={(e) => cambiar('preferencias', { ...datos.preferencias, idiomaKaty: e.target.value as IdiomaKaty })}
              className={claseControl}
            >
              <option value="ambos">Inglés y castellano</option>
              <option value="es">Castellano</option>
              <option value="en">Inglés</option>
            </select>
          )}
        </Campo>
        <Campo id="voz" etiqueta="Voz de respaldo en inglés" ayuda="La de la compu, para lo que no tiene audio grabado.">
          {(p) => (
            <select
              {...p}
              value={datos.preferencias.voz}
              onChange={(e) => cambiar('preferencias', { ...datos.preferencias, voz: e.target.value as 'en-US' | 'en-GB' })}
              className={claseControl}
            >
              <option value="en-US">Estados Unidos</option>
              <option value="en-GB">Reino Unido</option>
            </select>
          )}
        </Campo>
        <Campo id="velocidad" etiqueta="Velocidad de la voz">
          {(p) => (
            <select
              {...p}
              value={datos.preferencias.velocidad}
              onChange={(e) => cambiar('preferencias', { ...datos.preferencias, velocidad: e.target.value as 'normal' | 'lenta' })}
              className={claseControl}
            >
              <option value="normal">Normal</option>
              <option value="lenta">Lenta (Tortuga)</option>
            </select>
          )}
        </Campo>
        {(
          [
            ['letraGrande', 'Letra más grande'],
            ['bajoEstimulo', 'Bajo estímulo (sin animaciones)'],
          ] as const
        ).map(([clave, texto]) => (
          <label key={clave} className="flex min-h-12 cursor-pointer items-center gap-3 font-titulo">
            <input
              type="checkbox"
              checked={datos.preferencias[clave]}
              onChange={(e) => cambiar('preferencias', { ...datos.preferencias, [clave]: e.target.checked })}
              className="size-6 accent-violeta"
            />
            {texto}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : textoGuardar}
        </Button>
        {onCancelar && (
          <Button type="button" variant="outline" onClick={onCancelar}>
            Volver sin guardar
          </Button>
        )}
      </div>
    </form>
  )
}
