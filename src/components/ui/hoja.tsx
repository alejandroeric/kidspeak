import type { ReactNode } from 'react'

// Cada sección es una hoja de papel claro con borde dorado, como la hoja de las estaciones,
// con su dibujo y su título adentro.
export function Hoja({ id, titulo, dibujo, children }: { id: string; titulo: string; dibujo: ReactNode; children: ReactNode }) {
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
