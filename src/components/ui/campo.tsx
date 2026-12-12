import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Campo de formulario accesible: etiqueta, ayuda y error conectados al control por id.
type Props = {
  id: string
  etiqueta: string
  ayuda?: string
  error?: string
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
  className?: string
}

export function Campo({ id, etiqueta, ayuda, error, children, className }: Props) {
  const idAyuda = ayuda ? `${id}-ayuda` : undefined
  const idError = error ? `${id}-error` : undefined
  const describedby = [idAyuda, idError].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="font-titulo font-medium text-tinta">
        {etiqueta}
      </label>
      {ayuda && (
        <p id={idAyuda} className="text-sm text-tinta-suave">
          {ayuda}
        </p>
      )}
      {children({ id, 'aria-describedby': describedby, 'aria-invalid': error ? true : undefined })}
      {error && (
        <p id={idError} className="rounded-md bg-amarillo-claro px-2 py-1 text-sm text-tinta">
          {error}
        </p>
      )}
    </div>
  )
}

/** Estilo común de inputs y selects: 48 px de alto, borde visible (contraste ≥ 3:1). */
export const claseControl =
  'h-12 w-full rounded-lg border-2 border-tinta-suave bg-superficie px-3 text-base text-tinta aria-invalid:border-amarillo-borde'
