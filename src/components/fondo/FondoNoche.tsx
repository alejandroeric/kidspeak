// Estrellas y luciérnagas sobre la parte de arriba de la página (la noche); hacia abajo se
// desvanecen, donde la noche se aclara. Puro adorno: los lectores de pantalla lo saltean.
// Las posiciones salen de una cuenta fija (no al azar), así la página se ve igual cada vez.

const ESTRELLAS = Array.from({ length: 46 }, (_, i) => ({
  left: (i * 37.3) % 100,
  top: (i * 53.7) % 100,
  demora: -((i * 0.77) % 3.5),
}))
const LUCIERNAGAS = Array.from({ length: 9 }, (_, i) => ({
  left: 6 + ((i * 41.9) % 88),
  top: 12 + ((i * 29.3) % 80),
  demora: -((i * 1.3) % 9),
}))

export function FondoNoche() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[40rem] overflow-hidden [mask-image:linear-gradient(#000_55%,transparent)]"
    >
      {ESTRELLAS.map((e, i) => (
        <span key={`e${i}`} className="estrella" style={{ left: `${e.left}%`, top: `${e.top}%`, animationDelay: `${e.demora}s` }} />
      ))}
      {LUCIERNAGAS.map((l, i) => (
        <span key={`l${i}`} className="luciernaga" style={{ left: `${l.left}%`, top: `${l.top}%`, animationDelay: `${l.demora}s` }} />
      ))}
    </div>
  )
}
