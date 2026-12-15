import { MotionConfig } from 'motion/react'
import { pedirCodigo, verificarCodigo } from './auth/acciones'
import { useSesion } from './auth/useSesion'
import { AppConSesion } from './AppConSesion'
import { FondoNoche } from './components/fondo/FondoNoche'
import { Demo } from './pages/Demo'
import { Ingresar } from './pantallas/Ingresar'
import { Mensaje } from './pantallas/Mensaje'

// MotionConfig "user": si el sistema pide reducir movimiento, Motion lo respeta en toda la app.
export default function App() {
  const sesion = useSesion()

  // La demo de componentes de la Etapa 1 sigue disponible en #demo.
  if (location.hash === '#demo') {
    return (
      <MotionConfig reducedMotion="user">
        <Demo />
      </MotionConfig>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <FondoNoche />
      {sesion === undefined ? (
        <Mensaje emocion="pensando" titulo="Preparando todo…" />
      ) : sesion === null ? (
        <Ingresar pedirCodigo={pedirCodigo} verificarCodigo={verificarCodigo} />
      ) : (
        <AppConSesion key={sesion.user.id} usuarioId={sesion.user.id} />
      )}
    </MotionConfig>
  )
}
