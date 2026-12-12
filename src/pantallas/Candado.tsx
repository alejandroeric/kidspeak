import { Lock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Campo, claseControl } from '@/components/ui/campo'
import { nuevoDesafio, respuestaCorrecta, type Desafio } from '@/perfil/candado'

type Props = {
  onAbrir: () => void
  onCancelar?: () => void
  /** Para los tests. */
  desafioInicial?: Desafio
}

export function Candado({ onAbrir, onCancelar, desafioInicial }: Props) {
  const [desafio, setDesafio] = useState(() => desafioInicial ?? nuevoDesafio())
  const [respuesta, setRespuesta] = useState('')
  const [error, setError] = useState<string>()

  function probar(e: FormEvent) {
    e.preventDefault()
    if (respuestaCorrecta(desafio, respuesta)) {
      onAbrir()
      return
    }
    setError('No es esa. Probá con esta otra cuenta.')
    setDesafio(nuevoDesafio())
    setRespuesta('')
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <form onSubmit={probar} noValidate className="flex flex-col gap-4 rounded-2xl border-2 border-linea bg-superficie p-6">
        <div className="flex items-center gap-3">
          <Lock aria-hidden="true" className="size-7 text-indigo" />
          <h1 className="text-2xl">Modo adulto</h1>
        </div>
        <p>Para entrar, resolvé esta cuenta.</p>
        <Campo id="respuesta-candado" etiqueta={`¿Cuánto es ${desafio.a} × ${desafio.b}?`} error={error}>
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              autoComplete="off"
              value={respuesta}
              onChange={(e) => setRespuesta(e.target.value)}
              className={claseControl}
            />
          )}
        </Campo>
        <div className="flex flex-wrap gap-3">
          <Button type="submit">Entrar al modo adulto</Button>
          {onCancelar && (
            <Button type="button" variant="outline" onClick={onCancelar}>
              Volver
            </Button>
          )}
        </div>
      </form>
    </main>
  )
}
