import { motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { NOMBRE_EMOCION, type Emocion } from './emociones'

// Katy PROVISORIA: gata calicó geométrica. Se reemplaza por el diseño definitivo manteniendo
// esta misma interfaz (emocion, tamano, className) y el lienzo de 200×200.

const TINTA = 'var(--color-tinta)'
const BLANCO = '#fffdf8'
const NARANJA = '#e98a3c'
const NEGRO = '#2b2433'
const AMARILLO = 'var(--color-amarillo)'

type Props = {
  emocion: Emocion
  /** Lado en px. Se ve bien desde 48. */
  tamano?: number
  className?: string
  /** Si acompaña a algo que ya tiene su texto, los lectores de pantalla la saltean. */
  decorativa?: boolean
}

export function Katy({ emocion, tamano = 160, className, decorativa = false }: Props) {
  const id = useId()
  const reducir = useReducedMotion()
  const clipCabeza = `${id}-cabeza`
  const clipCuerpo = `${id}-cuerpo`
  const ladeada = emocion === 'confundida'
  const ojosAbiertos = emocion !== 'celebrando' && emocion !== 'descansando'

  return (
    <svg
      role={decorativa ? undefined : 'img'}
      aria-label={decorativa ? undefined : `Katy ${NOMBRE_EMOCION[emocion]}`}
      aria-hidden={decorativa || undefined}
      data-emocion={emocion}
      viewBox="0 0 200 200"
      width={tamano}
      height={tamano}
      className={className}
    >
      <defs>
        <clipPath id={clipCabeza}>
          <circle cx="100" cy="88" r="46" />
        </clipPath>
        <clipPath id={clipCuerpo}>
          <ellipse cx="100" cy="155" rx="48" ry="38" />
        </clipPath>
      </defs>

      {/* Cola: detrás del cuerpo. Arriba cuando celebra, enroscada cuando descansa. */}
      <g data-parte="cola" strokeLinecap="round" fill="none">
        <path d={RUTA_COLA[emocion]} stroke={TINTA} strokeWidth="16" />
        <path d={RUTA_COLA[emocion]} stroke={NARANJA} strokeWidth="9" />
      </g>

      {/* Cuerpo con mancha naranja */}
      <g data-parte="cuerpo">
        <ellipse cx="100" cy="155" rx="48" ry="38" fill={BLANCO} />
        <g clipPath={`url(#${clipCuerpo})`}>
          <ellipse cx="130" cy="165" rx="30" ry="24" fill={NARANJA} />
          <circle cx="72" cy="185" r="14" fill={NEGRO} />
        </g>
        <ellipse cx="100" cy="155" rx="48" ry="38" fill="none" stroke={TINTA} strokeWidth="3" />
      </g>

      <Patas emocion={emocion} />

      {/* Cabeza: se ladea cuando está confundida */}
      <g data-parte="cabeza" transform={ladeada ? 'rotate(-12 100 100)' : undefined}>
        <Orejas caida={ladeada} />
        <circle cx="100" cy="88" r="46" fill={BLANCO} />
        <g clipPath={`url(#${clipCabeza})`}>
          <circle cx="68" cy="62" r="30" fill={NARANJA} />
          <circle cx="136" cy="58" r="24" fill={NEGRO} />
        </g>
        <circle cx="100" cy="88" r="46" fill="none" stroke={TINTA} strokeWidth="3" />

        {ojosAbiertos ? (
          <motion.g
            data-parte="ojos"
            style={{ transformOrigin: '100px 92px' }}
            animate={reducir ? undefined : { scaleY: [1, 1, 0.1, 1] }}
            transition={reducir ? undefined : { duration: 4, times: [0, 0.92, 0.96, 1], repeat: Infinity }}
          >
            <Ojos emocion={emocion} />
          </motion.g>
        ) : (
          <g data-parte="ojos">
            <Ojos emocion={emocion} />
          </g>
        )}

        {/* Nariz y bigotes */}
        <path d="M95 102 h10 l-5 6 z" fill={TINTA} />
        <g stroke={TINTA} strokeWidth="2" strokeLinecap="round">
          <path d="M62 104 l-18 -3 M62 110 l-18 3" />
          <path d="M138 104 l18 -3 M138 110 l18 3" />
        </g>
        <Boca emocion={emocion} />
      </g>

      <Extras emocion={emocion} />
    </svg>
  )
}

const RUTA_COLA: Record<Emocion, string> = {
  contenta: 'M140 168 C 170 160, 178 130, 166 112',
  pensando: 'M140 168 C 172 166, 182 140, 172 124',
  confundida: 'M140 170 C 168 176, 182 160, 180 144',
  celebrando: 'M138 150 C 160 120, 176 96, 170 70',
  descansando: 'M60 182 C 90 196, 130 196, 150 180',
}

function Orejas({ caida }: { caida: boolean }) {
  return (
    <g data-parte="orejas" stroke={TINTA} strokeWidth="3" strokeLinejoin="round">
      <path d="M60 66 L58 22 L94 46 Z" fill={NARANJA} />
      {caida ? (
        <path d="M140 66 L172 50 L114 46 Z" fill={NEGRO} />
      ) : (
        <path d="M140 66 L142 22 L106 46 Z" fill={NEGRO} />
      )}
    </g>
  )
}

function Ojos({ emocion }: { emocion: Emocion }) {
  switch (emocion) {
    case 'celebrando':
      // Ojos felices: arcos hacia arriba
      return (
        <g stroke={TINTA} strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M74 94 q8 -10 16 0" />
          <path d="M110 94 q8 -10 16 0" />
        </g>
      )
    case 'descansando':
      // Ojos cerrados: arcos hacia abajo
      return (
        <g stroke={TINTA} strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M74 90 q8 8 16 0" />
          <path d="M110 90 q8 8 16 0" />
        </g>
      )
    case 'pensando':
      // Mira hacia arriba
      return (
        <g fill={TINTA}>
          <circle cx="82" cy="88" r="7" />
          <circle cx="118" cy="88" r="7" />
          <circle cx="84" cy="85" r="2.5" fill={BLANCO} />
          <circle cx="120" cy="85" r="2.5" fill={BLANCO} />
        </g>
      )
    case 'confundida':
      // Un ojo más grande que el otro
      return (
        <g fill={TINTA}>
          <circle cx="82" cy="92" r="6" />
          <circle cx="118" cy="92" r="9" />
          <circle cx="84" cy="90" r="2" fill={BLANCO} />
          <circle cx="121" cy="89" r="3" fill={BLANCO} />
        </g>
      )
    default:
      return (
        <g fill={TINTA}>
          <circle cx="82" cy="92" r="7.5" />
          <circle cx="118" cy="92" r="7.5" />
          <circle cx="84.5" cy="89.5" r="2.5" fill={BLANCO} />
          <circle cx="120.5" cy="89.5" r="2.5" fill={BLANCO} />
        </g>
      )
  }
}

function Boca({ emocion }: { emocion: Emocion }) {
  const trazo = { stroke: TINTA, strokeWidth: 3, strokeLinecap: 'round' as const, fill: 'none' }
  switch (emocion) {
    case 'celebrando':
      return <path d="M88 112 q12 16 24 0 z" fill={TINTA} stroke={TINTA} strokeWidth="2" strokeLinejoin="round" />
    case 'pensando':
      return <path d="M94 116 h12" {...trazo} />
    case 'confundida':
      return <path d="M90 117 q5 -4 10 0 q5 4 10 0" {...trazo} />
    case 'descansando':
      return <path d="M95 114 q5 4 10 0" {...trazo} />
    default:
      return <path d="M88 110 q6 7 12 0 q6 7 12 0" {...trazo} />
  }
}

function Patas({ emocion }: { emocion: Emocion }) {
  const pata = { fill: BLANCO, stroke: TINTA, strokeWidth: 3 }
  if (emocion === 'celebrando') {
    // Brazos arriba
    return (
      <g data-parte="patas">
        <ellipse cx="44" cy="96" rx="11" ry="20" transform="rotate(-25 44 96)" {...pata} />
        <ellipse cx="156" cy="96" rx="11" ry="20" transform="rotate(25 156 96)" {...pata} />
      </g>
    )
  }
  if (emocion === 'descansando') return null
  return (
    <g data-parte="patas">
      <ellipse cx="80" cy="188" rx="13" ry="8" {...pata} />
      {emocion === 'pensando' ? (
        // Pata en el mentón: se dibuja arriba de la cabeza en <Extras>
        null
      ) : (
        <ellipse cx="120" cy="188" rx="13" ry="8" {...pata} />
      )}
    </g>
  )
}

function Extras({ emocion }: { emocion: Emocion }) {
  switch (emocion) {
    case 'pensando':
      return (
        <g data-parte="extras">
          <ellipse cx="122" cy="132" rx="12" ry="9" fill={BLANCO} stroke={TINTA} strokeWidth="3" />
          <circle cx="160" cy="40" r="5" fill={AMARILLO} stroke={TINTA} strokeWidth="2" />
          <circle cx="174" cy="24" r="8" fill={AMARILLO} stroke={TINTA} strokeWidth="2" />
        </g>
      )
    case 'celebrando':
      return (
        <g data-parte="extras" fill={AMARILLO} stroke={TINTA} strokeWidth="2" strokeLinejoin="round">
          <path d="M28 40 l4 9 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1 z" />
          <path d="M170 30 l3 7 l7 1 l-5 4 l1 7 l-6 -4 l-6 4 l1 -7 l-5 -4 l7 -1 z" />
        </g>
      )
    case 'descansando':
      return (
        <g data-parte="extras" fill={TINTA} fontFamily="var(--font-titulo)" fontWeight="600" aria-hidden="true">
          <text x="148" y="46" fontSize="18">z</text>
          <text x="162" y="30" fontSize="24">z</text>
        </g>
      )
    default:
      return null
  }
}
