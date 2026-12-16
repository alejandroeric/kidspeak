import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'

/** "O escribila": la respuesta escrita en vez de elegida. Se usa en Completar y en Encontrá el error. */
export function OEscribila({ onEscribir }: { onEscribir: (texto: string) => void }) {
  const [escrita, setEscrita] = useState('')

  function alEnviar(e: FormEvent) {
    e.preventDefault()
    if (escrita.trim()) onEscribir(escrita)
  }

  return (
    <form onSubmit={alEnviar} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm text-tinta-suave">
        O escribila
        <input
          value={escrita}
          onChange={(e) => setEscrita(e.target.value)}
          lang="en"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-12 w-40 rounded-lg border-2 border-tinta bg-superficie px-3 font-titulo text-lg text-tinta focus-visible:ring-4 focus-visible:ring-amarillo focus-visible:outline-none"
        />
      </label>
      <Button type="submit" variant="secondary" size="sm" disabled={!escrita.trim()}>
        Comprobar
      </Button>
    </form>
  )
}
