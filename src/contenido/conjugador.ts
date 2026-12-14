// Conjugador determinista: arma las formas de los 6 temas con reglas fijas, sin IA.
// Sirve para corregir respuestas y para verificar que el contenido preparado no tenga errores.

export type Sujeto = 'I' | 'you' | 'he' | 'she' | 'it' | 'we' | 'they'
export type Forma = 'afirmativa' | 'negativa' | 'pregunta'

const TERCERA: readonly Sujeto[] = ['he', 'she', 'it']
export const esTercera = (s: Sujeto) => TERCERA.includes(s)

/** Un sujeto como "my cat" o "Katy" se trata como he/she/it; "the dogs" como they. */
export function sujetoDe(frase: string): Sujeto {
  const limpio = frase.trim()
  const minuscula = limpio.toLowerCase()
  if (['i', 'you', 'he', 'she', 'it', 'we', 'they'].includes(minuscula)) return (minuscula === 'i' ? 'I' : minuscula) as Sujeto
  const ultima = minuscula.split(/\s+/).at(-1) ?? ''
  const plural = / and /.test(minuscula) || esPluralConocido(ultima)
  return plural ? 'they' : 'it'
}

const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const textoSujeto = (s: string) => (s === 'I' ? 'I' : s)

// ---------- To be ----------

export function toBe(sujeto: Sujeto): 'am' | 'is' | 'are' {
  if (sujeto === 'I') return 'am'
  return esTercera(sujeto) ? 'is' : 'are'
}

export function oracionToBe(sujeto: Sujeto, resto: string, forma: Forma): string {
  const verbo = toBe(sujeto)
  if (forma === 'afirmativa') return `${capitalizar(textoSujeto(sujeto))} ${verbo} ${resto}.`
  if (forma === 'negativa') return `${capitalizar(textoSujeto(sujeto))} ${verbo} not ${resto}.`
  return `${capitalizar(verbo)} ${textoSujeto(sujeto)} ${resto}?`
}

// ---------- Present simple ----------

const IRREGULARES_3RA: Record<string, string> = { have: 'has', go: 'goes', do: 'does', be: 'is' }

/** Verbo para he/she/it: play → plays, watch → watches, study → studies, have → has. */
export function terceraPersona(verbo: string): string {
  const v = verbo.toLowerCase()
  if (IRREGULARES_3RA[v]) return IRREGULARES_3RA[v]
  if (/(s|sh|ch|x|z|o)$/.test(v)) return `${v}es`
  if (/[^aeiou]y$/.test(v)) return `${v.slice(0, -1)}ies`
  return `${v}s`
}

export function presentSimple(sujeto: Sujeto, verbo: string, forma: Forma, resto = ''): string {
  const cola = resto ? ` ${resto}` : ''
  const tercera = esTercera(sujeto)
  if (forma === 'afirmativa') return `${capitalizar(textoSujeto(sujeto))} ${tercera ? terceraPersona(verbo) : verbo}${cola}.`
  const aux = tercera ? 'does' : 'do'
  if (forma === 'negativa') return `${capitalizar(textoSujeto(sujeto))} ${aux}n't ${verbo}${cola}.`
  return `${capitalizar(aux)} ${textoSujeto(sujeto)} ${verbo}${cola}?`
}

// ---------- Have got ----------

export function haveGot(sujeto: Sujeto, cosa: string, forma: Forma): string {
  const have = esTercera(sujeto) ? 'has' : 'have'
  if (forma === 'afirmativa') return `${capitalizar(textoSujeto(sujeto))} ${have} got ${cosa}.`
  if (forma === 'negativa') return `${capitalizar(textoSujeto(sujeto))} ${have}n't got ${cosa}.`
  return `${capitalizar(have)} ${textoSujeto(sujeto)} got ${cosa}?`
}

// ---------- Can ----------

export function can(sujeto: Sujeto, verbo: string, forma: Forma, resto = ''): string {
  const cola = resto ? ` ${resto}` : ''
  if (forma === 'afirmativa') return `${capitalizar(textoSujeto(sujeto))} can ${verbo}${cola}.`
  if (forma === 'negativa') return `${capitalizar(textoSujeto(sujeto))} can't ${verbo}${cola}.`
  return `Can ${textoSujeto(sujeto)} ${verbo}${cola}?`
}

// ---------- Plurales ----------

const PLURALES_IRREGULARES: Record<string, string> = {
  child: 'children',
  man: 'men',
  woman: 'women',
  person: 'people',
  mouse: 'mice',
  foot: 'feet',
  tooth: 'teeth',
  goose: 'geese',
  sheep: 'sheep',
  fish: 'fish',
  deer: 'deer',
}
// Terminan en o pero solo suman s.
const O_CON_S = new Set(['photo', 'piano', 'radio', 'zoo', 'video', 'kangaroo'])

export function plural(sustantivo: string): string {
  const s = sustantivo.toLowerCase()
  if (PLURALES_IRREGULARES[s]) return PLURALES_IRREGULARES[s]
  if (O_CON_S.has(s)) return `${s}s`
  if (/(s|sh|ch|x|z|o)$/.test(s)) return `${s}es`
  if (/[^aeiou]y$/.test(s)) return `${s.slice(0, -1)}ies`
  return `${s}s`
}

function esPluralConocido(palabra: string): boolean {
  if (Object.values(PLURALES_IRREGULARES).includes(palabra) && !Object.keys(PLURALES_IRREGULARES).includes(palabra)) return true
  return /[^s]s$/.test(palabra) && !['bus', 'class', 'glass'].includes(palabra)
}
