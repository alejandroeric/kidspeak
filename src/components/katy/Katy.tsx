import { motion, useReducedMotion } from 'motion/react'
import { NOMBRE_EMOCION, type Emocion } from './emociones'

// Katy: las ilustraciones 3D de "katy expresiones", en versión liviana (public/img/katy, las
// genera scripts/imagenes/optimizar.py). Misma interfaz de siempre: emocion, tamano, className.

type Props = {
  emocion: Emocion
  /** Lado en px. Se ve bien desde 48. */
  tamano?: number
  className?: string
  /** Si acompaña a algo que ya tiene su texto, los lectores de pantalla la saltean. */
  decorativa?: boolean
}

function imagenDeKaty(emocion: Emocion): string {
  return `${import.meta.env.BASE_URL}img/katy/${emocion}.webp`
}

export function Katy({ emocion, tamano = 160, className, decorativa = false }: Props) {
  const reducir = useReducedMotion()
  return (
    <motion.img
      // Al cambiar de emoción, un saltito chiquito avisa que Katy reaccionó.
      key={emocion}
      initial={reducir ? false : { scale: 0.9 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 16 }}
      src={imagenDeKaty(emocion)}
      alt={decorativa ? '' : `Katy ${NOMBRE_EMOCION[emocion]}`}
      aria-hidden={decorativa || undefined}
      data-emocion={emocion}
      width={tamano}
      height={tamano}
      draggable={false}
      className={className}
      style={{ filter: 'drop-shadow(0 6px 8px rgb(0 0 0 / 0.28))' }}
    />
  )
}
