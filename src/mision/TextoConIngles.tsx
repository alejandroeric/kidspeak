import type { TemaDeUnidad } from '@/contenido'
import { marcarIngles } from '@/voz/idiomas'

/** Una explicación en castellano con las palabras en inglés en negrita, para que se vea qué es inglés. */
export function TextoConIngles({ texto, tema }: { texto: string; tema?: TemaDeUnidad }) {
  return marcarIngles(texto, tema).map((p, i) =>
    p.ingles ? (
      <strong key={i} lang="en">
        {p.texto}
      </strong>
    ) : (
      p.texto
    ),
  )
}
