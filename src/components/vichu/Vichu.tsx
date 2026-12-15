import { motion, useReducedMotion } from 'motion/react'

// Vichu, la amiga pingüina de Katy que dice el inglés (con la voz de Isabella). Está quieta y,
// mientras suena su oración, saluda y da un saltito.

export function Vichu({ hablando, tamano = 56, className }: { hablando: boolean; tamano?: number; className?: string }) {
  const reducir = useReducedMotion()
  return (
    <motion.img
      src={`${import.meta.env.BASE_URL}img/amigos/${hablando ? 'vichu-habla' : 'vichu'}.webp`}
      alt={hablando ? 'Vichu está hablando' : 'Vichu'}
      data-hablando={hablando}
      width={tamano}
      height={tamano}
      draggable={false}
      className={className}
      animate={hablando && !reducir ? { y: [0, -6, 0] } : { y: 0 }}
      transition={hablando ? { duration: 0.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
      style={{ filter: 'drop-shadow(0 4px 6px rgb(0 0 0 / 0.25))' }}
    />
  )
}
