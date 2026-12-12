import type { ReactNode } from 'react'
import { Katy } from '@/components/katy/Katy'
import type { Emocion } from '@/components/katy/emociones'

// Pantalla simple con Katy y un mensaje: cargando, sin acceso, errores.
export function Mensaje({ emocion, titulo, children }: { emocion: Emocion; titulo: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <Katy emocion={emocion} tamano={140} decorativa />
      <h1 className="text-2xl">{titulo}</h1>
      {children}
    </main>
  )
}
