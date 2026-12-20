// Qué amigo de Katy saluda en la tarjeta de cada tema (archivos de public/img/amigos).

/** En los temas de siempre, uno que aparece en su cuento. */
const DE_SIEMPRE: Record<string, string> = {
  'to-be': 'conejita-saluda',
  'present-simple': 'vichu-habla',
  'have-got': 'osito-saluda',
  can: 'ranita-saluda',
  preposiciones: 'perrito-saluda',
  plurales: 'zorrito-saluda',
}
const AMIGOS = Object.values(DE_SIEMPRE)

/** El mismo tema tiene siempre el mismo amigo; en los que cargó ella, sale de las letras del nombre. */
export function amigoDelTema(tema: string): string {
  return DE_SIEMPRE[tema] ?? AMIGOS[[...tema].reduce((suma, letra) => suma + letra.charCodeAt(0), 0) % AMIGOS.length]
}
