// Los stickers del álbum y qué logro gana cada uno (ver PROMPT-kidspeak.md, Etapa 10).
// El id es el nombre del dibujo en imagenes/katy stickers. Cada logro tiene su lista de stickers:
// cada vez que lo logra, gana el primero de la lista que todavía no tiene. Los de una sola vez
// tienen un sticker; los que se repiten tienen varios, y cuando se terminan no se gana nada más.
// No se usan los que hablan de rachas o niveles que la app no tiene ("¡Racha de 7!",
// "¡7 días seguidos!", "¡No paraste!", "¡Racha de 30!", "¡Nivel 1 superado!", "¡Nivel superado!").

export type Sticker = {
  id: string
  /** Lo que dice el dibujo, si está en inglés: se muestra con su traducción y Katy lo lee. */
  en?: string
  /** Lo que dice el dibujo en castellano (o la traducción del inglés). */
  es: string
}

export const LOGROS = [
  'dias',
  'primera-tarea',
  'mision',
  'tema-dominado',
  'cuento',
  'cuaderno-al-dia',
  'pregunto',
  'grabacion',
  'trabalenguas',
  'primer-juego',
  'memoria-perfecta',
  'atrapa-perfecto',
  'escucha-perfecto',
] as const

export type Logro = (typeof LOGROS)[number]

/** Cuántos días practicados (en total, no seguidos) da cada sticker de "dias". */
export const DIAS_POR_STICKER = [1, 7, 15, 30, 50, 100] as const

export const STICKERS_DE: Record<Logro, readonly Sticker[]> = {
  dias: [
    { id: 'sticker_dia1', en: 'Day 1! You started your adventure!', es: '¡Día 1! ¡Empezaste tu aventura!' },
    { id: '7dias_practicando', es: '¡7 días practicando!' },
    { id: 'sticker_15dias', en: '15 days practicing!', es: '¡15 días practicando!' },
    // El 3 y no el primero: es el que tiene bien la tilde de "días".
    { id: '30dias_practicando3', es: '¡30 días practicando!' },
    { id: 'sticker_50dias_katy', en: '50 days of practice!', es: '¡50 días practicando!' },
    { id: 'sticker_100dias_katy', en: '100 days of practice!', es: '¡100 días practicando!' },
  ],
  'primera-tarea': [{ id: 'sticker2_tarea', es: '¡Tarea lista!' }],
  mision: [
    { id: 'mision_lograda4', es: '¡Primera Misión!' },
    { id: 'mision_lograda2', es: '¡Misión cumplida!' },
    { id: 'sticker2_lograste', es: '¡Lo lograste!' },
    { id: 'mision_lograda6', es: '¡Lo hiciste!' },
    { id: 'sticker2_muybien', es: '¡Muy bien!' },
    { id: 'sticker2_excelente', es: '¡Excelente!' },
    { id: '7dias_practicando5', es: '¡Qué constancia!' },
    { id: 'sticker2_perfecto', es: '¡Perfecto!' },
    { id: 'mision_lograda5', es: '¡Misión desbloqueada!' },
    { id: 'sticker2_estrella', es: '¡Súper estrella!' },
    { id: 'sticker2_orgullo', es: '¡Qué orgullo!' },
    { id: '30dias_practicando4', es: '¡Imparable!' },
    { id: 'sticker2_segui', es: '¡Seguí así!' },
  ],
  'tema-dominado': [
    { id: 'eng_tema_dominado', es: '¡Tema dominado!' },
    { id: 'eng_tema_dominado3', es: '¡Lo dominaste!' },
    { id: 'eng_tema_dominado2', en: 'Hello! Yes! English mastered!', es: '¡Hola! ¡Sí! ¡Inglés dominado!' },
    { id: 'eng_tema_dominado4', en: 'I can speak English!', es: '¡Puedo hablar inglés!' },
    { id: 'eng_tema_dominado6', es: '¡Sos una genia!' },
  ],
  cuento: [
    { id: 'sticker_cuento', en: 'You read a story in English!', es: '¡Leíste un cuento en inglés!' },
    { id: 'sticker_cuento2_katy', en: 'Bookworm!', es: '¡Ratón de biblioteca!' },
    { id: 'sticker_cuento3_katy', en: 'You understood the whole story!', es: '¡Entendiste todo el cuento!' },
  ],
  'cuaderno-al-dia': [
    { id: 'sticker_repaso', en: 'You reviewed everything!', es: '¡Repasaste todo!' },
    { id: 'sticker_repaso2_katy', en: 'Nothing gets past you!', es: '¡No se te escapa nada!' },
    { id: 'sticker_repaso3_katy', en: 'Elephant memory!', es: '¡Memoria de elefante!' },
  ],
  pregunto: [{ id: 'sticker_preguntar', en: 'Asking is brave!', es: '¡Preguntar es de valientes!' }],
  grabacion: [
    { id: 'sticker_microfono', en: 'I dared to speak!', es: '¡Me animé a hablar!' },
    { id: 'sticker_microfono2_katy', en: 'Your English sounds great!', es: '¡Qué bien suena tu inglés!' },
  ],
  trabalenguas: [
    { id: 'trabalenguas_primer', en: 'My first tongue twister!', es: '¡Mi primer trabalenguas!' },
    { id: 'trabalenguas__primer1', es: '¡Lo dijiste!' },
    { id: 'trabalenguas_primer2', es: '¡Qué lengua!' },
    { id: 'trabalenguas_primer3', en: 'Without stumbling!', es: '¡Sin trabarte!' },
    { id: 'trabalenguas_primer4', es: '¡Rapidísimo!' },
    { id: 'trabalenguas_primer5', es: '¡Sos una genia!' },
    { id: 'sticker_que_bien_te_salio', es: '¡Qué bien te salió!' },
    { id: 'sticker_katy_trabalengua1', en: 'Champion tongue!', es: '¡Lengua de campeona!' },
    { id: 'sticker_Katy_reina_trabalengua', en: 'Tongue twister queen!', es: '¡Reina de los trabalenguas!' },
  ],
  'primer-juego': [{ id: 'sticker_my_first_game', en: 'My first game!', es: '¡Mi primer juego!' }],
  'memoria-perfecta': [{ id: 'sticker_super_memory', en: 'Super memory!', es: '¡Súper memoria!' }],
  'atrapa-perfecto': [{ id: 'sticker_word_catcher1', en: 'Word catcher!', es: '¡Atrapapalabras!' }],
  // El de las palabras en globitos: las que escuchó y atrapó.
  'escucha-perfecto': [{ id: 'sticker_word_catcher2', en: 'Word catcher!', es: '¡Atrapaste todas las que escuchaste!' }],
}

/** La pista que se ve debajo de la silueta de un sticker que todavía no ganó. */
export const PISTA: Record<Logro, (vez: number) => string> = {
  dias: (vez) => (DIAS_POR_STICKER[vez] === 1 ? 'Practicá tu primer día' : `Practicá ${DIAS_POR_STICKER[vez]} días`),
  'primera-tarea': () => 'Cargá tu primera tarea',
  mision: (vez) => (vez === 0 ? 'Terminá tu primera Misión' : 'Terminá otra Misión'),
  'tema-dominado': () => 'Hacé "Probá sola" sin errores',
  cuento: (vez) => (vez === 0 ? 'Leé un cuento y contestá las preguntas' : 'Leé otro cuento y contestá las preguntas'),
  'cuaderno-al-dia': (vez) => (vez === 0 ? 'Terminá un repaso de tu cuaderno' : 'Terminá otro repaso de tu cuaderno'),
  pregunto: () => 'Tocá "¿No entendí?" cuando algo no se entienda',
  grabacion: (vez) => (vez === 0 ? 'Grabate en "Practicá cómo suena"' : 'Grabate otra vez en "Practicá cómo suena"'),
  trabalenguas: (vez) => (vez === 0 ? 'Decí tu primer trabalenguas' : 'Decí otro trabalenguas'),
  'primer-juego': () => 'Terminá tu primer juego',
  'memoria-perfecta': () => 'Hacé Memoria sin ningún error',
  'atrapa-perfecto': () => 'Atrapá todas las palabras a la primera',
  'escucha-perfecto': () => 'En "Escuchá y tocá", acertá todas a la primera',
}

/** Todos los stickers del álbum, en el orden en que se muestran, con su logro y su pista. */
export const ALBUM = LOGROS.flatMap((logro) => STICKERS_DE[logro].map((sticker, vez) => ({ ...sticker, logro, pista: PISTA[logro](vez) })))

/** La versión liviana del dibujo (public/img/stickers, la genera scripts/imagenes/optimizar.py). */
export const imagenDeSticker = (id: string) => `${import.meta.env.BASE_URL}img/stickers/${id}.webp`
