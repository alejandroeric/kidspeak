import { MotionConfig } from 'motion/react'
import { Demo } from './pages/Demo'

// Por ahora la app muestra la demo de la Etapa 1.
// MotionConfig "user": si el sistema pide reducir movimiento, Motion lo respeta en toda la app.
export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Demo />
    </MotionConfig>
  )
}
