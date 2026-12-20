// Las emociones de Katy y cuándo se usa cada una (ver PROMPT-kidspeak.md, sección 12).
export const EMOCIONES = [
  'contenta',
  'pensando',
  'confundida',
  'celebrando',
  'descansando',
  'animando',
  'escuchando',
  'estudiosa',
  'maestra',
] as const

export type Emocion = (typeof EMOCIONES)[number]

export const NOMBRE_EMOCION: Record<Emocion, string> = {
  contenta: 'contenta',
  pensando: 'pensando',
  confundida: 'confundida',
  celebrando: 'celebrando',
  descansando: 'descansando',
  animando: 'animando',
  escuchando: 'escuchando',
  estudiosa: 'estudiosa',
  maestra: 'maestra',
}

/** Para qué momento de la app es cada emoción. Lo usa la demo y sirve de guía al diseñarla. */
export const USO_EMOCION: Record<Emocion, string> = {
  contenta: 'Saludo, instrucciones e inicio de cada estación.',
  pensando: 'Mientras la app lee la tarea o prepara una pista.',
  confundida: 'Cuando tocás "¿No entendí?". Nunca para reaccionar a un error.',
  celebrando: 'Acierto, fin de estación o de Misión, sticker nuevo.',
  descansando: 'Botón de descanso, fin de la sesión o tope diario.',
  animando: 'Después de un error: alienta a probar otra vez.',
  escuchando: 'Practicá cómo suena.',
  estudiosa: 'Mi cuaderno de repaso.',
  maestra: 'Cuando explica la regla, en Explorá.',
}
