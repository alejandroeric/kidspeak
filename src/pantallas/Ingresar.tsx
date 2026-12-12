import { useState, type FormEvent } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { Campo, claseControl } from '@/components/ui/campo'

// Ingreso del adulto: mail → código que llega por mail → adentro.
// (El proyecto compartido manda un código en lugar de un link; sirve igual y es más cómodo en la notebook.)

export type ResultadoAuth = { ok: true } | { ok: false; mensaje: string }

type Props = {
  pedirCodigo: (mail: string) => Promise<ResultadoAuth>
  verificarCodigo: (mail: string, codigo: string) => Promise<ResultadoAuth>
}

export function Ingresar({ pedirCodigo, verificarCodigo }: Props) {
  const [paso, setPaso] = useState<'mail' | 'codigo'>('mail')
  const [mail, setMail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string>()
  const [aviso, setAviso] = useState<string>()
  const [ocupado, setOcupado] = useState(false)

  async function enviarMail(e?: FormEvent) {
    e?.preventDefault()
    const limpio = mail.trim()
    if (!/^\S+@\S+\.\S+$/.test(limpio)) {
      setError('Escribí un mail completo, por ejemplo nombre@correo.com.')
      return
    }
    setOcupado(true)
    setError(undefined)
    const r = await pedirCodigo(limpio)
    setOcupado(false)
    if (r.ok) {
      setPaso('codigo')
      setAviso(`Te mandamos un código a ${limpio}. Puede tardar un minuto; mirá también en spam.`)
    } else setError(r.mensaje)
  }

  async function entrar(e: FormEvent) {
    e.preventDefault()
    const limpio = codigo.replace(/\s/g, '')
    if (!/^\d{6,10}$/.test(limpio)) {
      setError('El código son solo números (los del mail).')
      return
    }
    setOcupado(true)
    setError(undefined)
    const r = await verificarCodigo(mail.trim(), limpio)
    setOcupado(false)
    if (!r.ok) setError(r.mensaje)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Katy emocion="contenta" tamano={120} decorativa />
        <h1 className="text-3xl">English Adventure</h1>
        <p className="text-tinta-suave">Entrada para el adulto. La alumna no necesita mail.</p>
      </div>

      {paso === 'mail' ? (
        <form onSubmit={enviarMail} noValidate className="flex flex-col gap-4 rounded-2xl border-2 border-linea bg-superficie p-6">
          <Campo id="mail" etiqueta="Tu mail" error={error}>
            {(p) => (
              <input
                {...p}
                type="email"
                autoComplete="email"
                value={mail}
                onChange={(e) => setMail(e.target.value)}
                className={claseControl}
              />
            )}
          </Campo>
          <Button type="submit" disabled={ocupado}>
            {ocupado ? 'Mandando…' : 'Mandarme el código'}
          </Button>
        </form>
      ) : (
        <form onSubmit={entrar} noValidate className="flex flex-col gap-4 rounded-2xl border-2 border-linea bg-superficie p-6">
          <p role="status" className="text-sm">
            {aviso}
          </p>
          <Campo id="codigo" etiqueta="Código del mail" error={error}>
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                autoComplete="one-time-code"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                className={`${claseControl} font-titulo text-2xl tracking-[0.3em]`}
              />
            )}
          </Campo>
          <Button type="submit" disabled={ocupado}>
            {ocupado ? 'Entrando…' : 'Entrar'}
          </Button>
          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => enviarMail()} disabled={ocupado}>
              Mandar otro código
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPaso('mail')
                setCodigo('')
                setError(undefined)
              }}
            >
              Cambiar mail
            </Button>
          </div>
        </form>
      )}
    </main>
  )
}
