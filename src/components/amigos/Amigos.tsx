import { cn } from '@/lib/utils'

// Los seis amigos de Katy juntos, de adorno: saludan o saltan para festejar.

const ALTO = { salta: 571, saluda: 444 }
const ANCHO = { salta: 800, saluda: 1000 }

export function Amigos({ grupo, className }: { grupo: 'salta' | 'saluda'; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}img/amigos/grupo-${grupo}.webp`}
      alt=""
      width={ANCHO[grupo]}
      height={ALTO[grupo]}
      draggable={false}
      className={cn('h-auto w-full', className)}
    />
  )
}
