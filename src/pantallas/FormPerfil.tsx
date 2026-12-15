import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Katy } from '@/components/katy/Katy'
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
} from '@/perfil/perfil'

const NOMBRE_HABILIDAD: Record<Habilidad, string> = {
  escuchar: 'Escuchar',
  hablar: 'Hablar',
  leer: 'Leer',
  escribir: 'Escribir',
}

const IMG = `${import.meta.env.BASE_URL}img/`

// Cada sección es una hoja de papel claro con borde dorado, como la hoja de las estaciones,
// con su dibujo y su título adentro.
function Hoja({ id, titulo, dibujo, children }: { id: string; titulo: string; dibujo: ReactNode; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-[1.75rem] border-[3px] border-oro-luz/70 bg-papel p-5 shadow-[0_0_36px_rgb(255_236_170/0.2),0_18px_40px_rgb(10_40_30/0.3)] md:p-7"
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-amarillo-claro ring-2 ring-oro-luz">{dibujo}</span>
        <h2 id={id} className="text-2xl">
          {titulo}
        </h2>
      </div>
      {children}
    </section>
  )
}

/** Píldora elegible (radio o checkbox oculto): con tilde cuando está elegida. */
const clasePildora = (elegida: boolean) =>
  cn(
    'flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-1.5 font-titulo transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-noche',
    elegida ? 'border-bosque bg-turquesa-claro shadow-[inset_0_-3px_0_rgb(29_77_64/0.25)]' : 'border-linea bg-superficie hover:border-bosque/50',
  )

function Tilde({ visible }: { visible: boolean }) {
  return visible ? <Check aria-hidden className="size-5 shrink-0 text-bosque" strokeWidth={3} /> : null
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
      <header className="flex items-center gap-4">
        <Katy emocion="pensando" tamano={96} decorativa className="shrink-0" />
        <div>
          <h1 className="text-3xl md:text-4xl">{titulo}</h1>
          <p className="mt-1 text-crema/85">Con esto Katy arma ejemplos a su medida. Lo podés cambiar cuando quieras.</p>
        </div>
      </header>

      <Hoja id="h-alumna" titulo="Sobre la alumna" dibujo={<Katy emocion="contenta" tamano={56} decorativa />}>
        <div className="grid gap-5 md:grid-cols-2">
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
              <input
                {...p}
                type="date"
                value={datos.fechaNacimiento}
                onChange={(e) => cambiar('fechaNacimiento', e.target.value)}
                className={claseControl}
              />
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
        </div>
      </Hoja>

      <Hoja id="h-nivel" titulo="Nivel de inglés" dibujo={<img src={`${IMG}amigos/vichu.webp`} alt="" width={56} height={56} />}>
        <p className="mb-5 text-tinta-suave">
          Elegí el punto de partida de cada habilidad. Después la app lo ajusta sola. Si no sabés, dejá "Inicial".
        </p>
        <div className="flex flex-col gap-5">
          {HABILIDADES.map((h) => (
            <fieldset key={h} className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
              <legend className="mb-2 font-titulo text-lg font-medium text-bosque md:float-left md:mb-0 md:w-24">{NOMBRE_HABILIDAD[h]}</legend>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {NIVELES.map((n) => {
                  const elegido = datos.niveles[h] === n
                  const [nombre, examen] = NOMBRE_NIVEL[n].split(' (')
                  return (
                    <label key={n} className={cn(clasePildora(elegido), 'gap-1 px-3 text-sm sm:gap-2 sm:px-4 sm:text-base')}>
                      <input
                        type="radio"
                        name={`nivel-${h}`}
                        className="sr-only"
                        checked={elegido}
                        onChange={() => cambiar('niveles', { ...datos.niveles, [h]: n })}
                      />
                      <Tilde visible={elegido} />
                      {nombre}
                      <span className="hidden text-sm font-normal text-tinta-suave sm:inline">{examen?.replace(')', '')}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </Hoja>

      <Hoja id="h-intereses" titulo="Intereses" dibujo={<img src={`${IMG}amigos/osito.webp`} alt="" width={56} height={56} />}>
        <p className="mb-4 text-tinta-suave">Se usan para que los ejemplos le resulten cercanos.</p>
        <div className="flex flex-wrap gap-2">
          {INTERESES.map((interes) => {
            const elegido = datos.intereses.includes(interes)
            return (
              <label key={interes} className={cn(clasePildora(elegido), 'capitalize')}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={elegido}
                  onChange={() => cambiar('intereses', elegido ? datos.intereses.filter((i) => i !== interes) : [...datos.intereses, interes])}
                />
                <Tilde visible={elegido} />
                {interes}
              </label>
            )
          })}
        </div>
      </Hoja>

      <Hoja id="h-preferencias" titulo="Preferencias" dibujo={<Katy emocion="descansando" tamano={56} decorativa />}>
        <div className="grid gap-5 md:grid-cols-2">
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
          <div className="flex flex-col justify-end gap-2">
            {(
              [
                ['letraGrande', 'Letra más grande'],
                ['bajoEstimulo', 'Bajo estímulo (sin animaciones)'],
              ] as const
            ).map(([clave, texto]) => (
              <label key={clave} className="flex min-h-12 cursor-pointer items-center gap-3 font-titulo">
                <input
                  type="checkbox"
                  role="switch"
                  checked={datos.preferencias[clave]}
                  onChange={(e) => cambiar('preferencias', { ...datos.preferencias, [clave]: e.target.checked })}
                  className="peer sr-only"
                />
                {/* Interruptor: el riel se pinta de verde y la bolita corre cuando está prendido. */}
                <span
                  aria-hidden
                  className="relative h-8 w-14 shrink-0 rounded-full border-2 border-tinta-suave bg-linea transition-colors peer-checked:border-bosque peer-checked:bg-bosque peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noche after:absolute after:top-0.5 after:left-0.5 after:size-6 after:rounded-full after:bg-superficie after:shadow after:transition-transform peer-checked:after:translate-x-6 motion-reduce:after:transition-none"
                />
                {texto}
              </label>
            ))}
          </div>
        </div>
      </Hoja>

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
