// Las paradas del mapa de "¿Cómo funciona?".

/** Lo que dice Katy en cada parada. El script katy-voz graba estas frases (scripts/katy-voz/frases-extra.json). */
export const PARADAS = [
  { id: 'como-tarea', titulo: 'Subís tu tarea', texto: 'Le sacás una foto a tu tarea de inglés y yo armo todo con ese tema.' },
  { id: 'como-mision', titulo: 'Hacés la Misión', texto: 'Después hacés la Misión: seis paradas para aprender el tema paso a paso.' },
  { id: 'como-ayuda', titulo: 'Si no entendés, me llamás', texto: 'Si algo no se entiende, tocás ¿No entendí? y te lo explico de otra forma.' },
  { id: 'como-cuaderno', titulo: 'Repasás en tu cuaderno', texto: 'Lo que te costó vuelve a tu cuaderno otro día, hasta que te salga solito.' },
  // PRONTO: cuando esté la Etapa 8 (pronunciación), sacarle `pronto` y cambiar el texto.
  { id: 'como-suena', titulo: 'Practicás cómo suena', texto: 'Muy pronto vas a poder grabarte y escuchar cómo suena tu inglés.', pronto: true },
] as const
