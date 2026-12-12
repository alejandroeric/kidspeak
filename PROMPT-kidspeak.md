# Prompt: KidSpeak & Grammar Lab — v3 (MVP)

Versión corregida del prompt maestro v2 (`prompt ingles.docx`). Este archivo es la única fuente de
verdad: se construye **solo el MVP (etapas de la sección 13)**, una etapa por vez. La sección 14 es la hoja de
ruta futura y no se construye hasta que la alumna haya usado el MVP unas semanas.

## Cómo trabajar (leer primero)

- Si algo de este prompt choca con el `CLAUDE.md` global o del proyecto, manda el `CLAUDE.md`.
- Una sola etapa por vez. Al terminar: tests automáticos en verde, `npm run build` sin errores,
  prueba en el navegador en notebook y en celular (375 px), resumen de qué quedó hecho, qué quedó
  sin probar y qué falta. Después esperar mi confirmación. No escribir código de etapas futuras.
- Lo que se puede calcular (fechas de repaso, cajas Leitner, conjugaciones, puntajes de
  pronunciación) lo hace el código, no la IA.

---

## 1. Rol y objetivo

Actuá como Arquitecto de Software Senior, Desarrollador Full-Stack y Diseñador UX especializado en
EdTech infantil. Vamos a construir una aplicación web para enseñar inglés a **mi hija (en adelante, "la alumna")**, que
está en primaria y habla español rioplatense. Nombre visible: **"English Adventure"** (decidido;
"kidspeak" queda solo como nombre técnico del repo, la dirección y el esquema de la base).

Objetivo pedagógico: que entienda la gramática, la use en las cuatro habilidades (escuchar, hablar,
leer, escribir) y disfrute el proceso. La app acompaña la tarea escolar, no la reemplaza.

## 2. Para quién es

- **Una sola usuaria real: la alumna.** El adulto (yo) tiene la cuenta; adentro está el perfil de la alumna.
  El modelo de datos admite más de un perfil (por ejemplo, un hermano), pero la interfaz del MVP se
  diseña para uno.
- **Dispositivo principal: notebook** (pantallas de 1366×768 en adelante, teclado y mouse o
  touchpad). Tiene que funcionar bien también en celular de 375 px.
- **El progreso se guarda en la nube** (Supabase), con copia local para que la app siga funcionando
  si se corta internet y sincronice al volver.
- Es una app personal, sin fines comerciales. No hay registro abierto al público.

## 3. Principios pedagógicos no negociables

1. **Nunca dar las respuestas de la tarea.** Si la foto o el texto tiene ejercicios sin resolver, se
   explica el método con un ejemplo paralelo y se generan ejercicios gemelos. Ella resuelve primero.
2. **Error sin castigo.** No hay vidas, puntos negativos ni rachas. El error muestra una pista
   amarilla y permite reintentar.
3. **Progreso que nunca baja.** En lugar de rachas (que funcionan por miedo a perder), se muestra un
   contador de "días que practicaste" que solo sube, y stickers coleccionables por logros concretos.
4. **Español como andamio, inglés como meta.** Explicaciones en español simple y cercano; ejemplos y
   práctica en inglés.
5. **Contenido comprensible (i+1).** Todo texto usa en su gran mayoría palabras y estructuras ya
   vistas, con muy pocas palabras nuevas, siempre ayudadas por imagen o glosa.
6. **Contraste con el español.** Cada tema incluye "trampas del español" ("Is raining" sin sujeto,
   "I have 10 years", orden de adjetivos, la "e" inicial en *school*).
7. **Dominio antes que avance.** Se avanza por dominio de cada estructura, no por estrellas.
8. **Corto y frecuente.** Sesiones de 3 a 10 minutos con cierre claro y recompensa.

## 4. Perfil de la alumna

Se carga desde el modo adulto la primera vez y es editable:

- Apodo (lo que ve en pantalla; nunca se manda a la IA).
- Fecha de nacimiento (la edad la calcula el código) y grado escolar.
- **Nivel CEFR por habilidad** (preA1, A1, A2), separado de la edad. El adulto elige el nivel
  inicial; después se ajusta solo con el dominio medido en los ejercicios (cálculo en código).
- Intereses (animales, espacio, deportes…) para personalizar ejemplos.
- Preferencias: voz en-US o en-GB, velocidad, modo de bajo estímulo y tamaño de letra.

Con el perfil, la app compara el nivel del tema detectado en la tarea con el nivel de la alumna y avisa
con amabilidad si está por encima o por debajo.

## 5. Stack y arquitectura

- **Frontend:** Vite + React + TypeScript + Tailwind CSS. Componentes con shadcn/ui, íconos Lucide,
  animaciones con Motion (respetando `prefers-reduced-motion`). Tipografía Nunito o Fredoka
  instalada con `@fontsource` (sin CDN).
- **Publicación:** GitHub Pages, con GitHub Actions: cada push a `main` corre tests y build, y solo
  si pasan publica. La app queda como archivos estáticos, así que se puede mudar a otra plataforma
  (Vercel, Netlify, Cloudflare) sin cambiar código.
- **Backend:** Supabase.
  - **Auth:** login del adulto con link mágico por mail (sin contraseña). Registro público
    desactivado: solo existe mi cuenta.
  - **Base de datos:** Postgres con RLS activado en todas las tablas; cada fila pertenece al usuario
    logueado.
  - **Edge Functions:** toda llamada a IA pasa por acá. La API key de Anthropic vive solo en los
    secrets de Supabase, nunca en el navegador ni en el repo.
  - La URL y la clave publicable de Supabase van en variables de entorno (`.env` local y variables
    del repositorio en GitHub), nunca escritas en el código.
  - Workflow programado que consulta la base dos veces por semana, para que el plan gratis no pause
    el proyecto por inactividad (igual que en el truco).
- **Persistencia:** capa `storage/` tipo repositorio con dos implementaciones: Supabase (fuente de
  verdad) e IndexedDB (copia local y cola de cambios pendientes sin conexión). Las pantallas solo
  hablan con el repositorio.
- **Validación:** toda salida de IA se pide en JSON y se valida con Zod. Si falla, un reintento con
  el error de validación; si vuelve a fallar, contenido de respaldo.
- **Tests:** Vitest para lógica y componentes; Playwright para el flujo principal de punta a punta.

## 6. Uso de la IA sin gastar tokens de más

Regla general: **la IA se usa solo para lo que no se puede tener preparado de antemano.**

1. **Contenido base preparado, no generado en vivo.** Explicaciones, estrategias de Katy, banco de
   ejercicios, cuentos y trabalenguas de los 6 temas se generan **una sola vez** con un script local
   (`npm run generar-contenido`), los reviso a mano y quedan como archivos JSON en `knowledge/` y
   `content/`, versionados en git. La app los lee como archivos estáticos: **cero tokens al usarlos.**
2. **IA en vivo solo para dos cosas:**
   - Leer la foto o el texto de la tarea y armar la unidad de estudio (tema, nivel, vocabulario).
   - Generar ejercicios gemelos con el vocabulario específico de esa tarea, cuando el banco
     preparado no alcanza.
3. **Caché:** cada pedido se identifica con un hash del texto extraído y del tipo de pedido. Si ya
   existe en la tabla de caché, se devuelve sin llamar a la IA.
4. **Modelo según la tarea:** nombres de modelo en variables de entorno (`AI_MODEL_SMART` para leer
   fotos, `AI_MODEL_FAST` para gemelos). `max_tokens` acotado por tipo de pedido. Prompts de sistema
   con prompt caching.
5. **Fotos livianas:** se comprimen y redimensionan en el navegador antes de subirlas (lado mayor
   1600 px, JPEG 0,8). La foto no se guarda.
6. **Tope diario:** la Edge Function cuenta las llamadas por usuario y por día en la base y corta al
   llegar al límite (configurable, por ejemplo 20). Al llegar, la app sigue funcionando con el
   contenido preparado y Katy lo explica con amabilidad.
7. **Tests sin gastar:** todos los tests automáticos y la CI usan un proveedor de IA falso
   (`FakeAIProvider`) con respuestas fijas. Existe un solo script manual de prueba con IA real, que
   se corre a pedido y nunca en la CI.
8. Capa de proveedor abstracta (`ai-provider.ts`) con Anthropic como opción principal, para poder
   cambiar de proveedor sin tocar el resto.

## 7. Currículo ancla

- Columna vertebral: niveles Cambridge Young Learners — Starters (preA1), Movers (A1) y Flyers (A2).
  Cada tema lleva nivel y temas de vocabulario.
- `curriculum/` con la progresión de gramática y vocabulario por nivel, con listas propias alineadas
  al nivel (no copiar listas oficiales con derechos de autor).
- **Temas del MVP (6):** Verb To Be, Present Simple, Have Got, Can/Can't, preposiciones de lugar y
  plurales.
- **Grafo de prerrequisitos:** Verb To Be antes de los demás; Present Simple antes de las preguntas
  con do/does.

## 8. Alcance del MVP

### Entra

- **Subir la tarea** (foto comprimida o texto pegado); la app detecta tema y nivel y lo compara con
  el perfil de la alumna.
- **Misión de tarea de 5 estaciones**, con aspecto de camino:
  1. Explorá: explicación simple (regla en una frase, analogía, ejemplos con audio, trampa del
     español).
  2. Mirá y escuchá: tres ejemplos con audio y la parte clave resaltada.
  3. Practicá con ayuda: ejercicios gemelos con pistas amarillas.
  4. Probá sola: más gemelos, sin pistas.
  5. Volvé a tu tarea: lista para que resuelva sola los ejercicios de la escuela. La app nunca da las
     respuestas.
  Si falla la estación 3, la Misión agrega una estación de prerrequisito según el grafo.
- **3 tipos de ejercicio:** completar, ordenar la oración (arrastrar bloques o tocar, y también con
  teclado) y encontrar el error.
- **Bloques de color** para funciones de la oración: Sujeto azul, Auxiliar naranja, Verbo verde,
  Complemento violeta.
- **Katy**, la gata calicó, como guía, con el botón "¿No entendí?" adaptativo (sin preguntas libres).
- **Un cuento corto por tema** para leer y escuchar con resaltado de la palabra que suena.
- **Cuaderno de Errores** con repaso espaciado Leitner y Entrenamiento Rápido de 3 minutos.
- **Pronunciación liviana** con micrófono y 3 o 4 trabalenguas.
- **Modo adulto mínimo:** candado parental sencillo (una cuenta matemática) para editar el perfil.

### Queda afuera (no construir)

Preguntas libres a Katy, vocabulario con tarjetas, resumen semanal, hojas imprimibles, bandas de
edad, PWA instalable, métricas, panel de administración y búsqueda en la web. Ver sección 14.

## 9. Datos

Tablas en Supabase (todas con RLS por usuario) y su espejo local:

- `profiles` (perfil de la alumna, sección 4).
- `study_units` (unidad creada desde una tarea: tema, nivel, vocabulario, texto extraído sin nombres
  propios).
- `exercise_attempts` (intento, acierto al primer intento, pistas usadas).
- `mistake_items` (estructura o palabra, caja Leitner, próxima fecha de repaso).
- `tutor_sessions` (qué estrategia de Katy funcionó por tipo de concepto).
- `rewards` (stickers y días practicados).
- `ai_cache` y `ai_usage` (caché y conteo diario de llamadas; solo accesibles desde la Edge
  Function).

## 10. Voz y pronunciación

- **TTS:** `speechSynthesis` con voces en-US y en-GB, velocidad Tortuga y Normal (y Conejo en
  pronunciación). Detectar qué voces hay y avisar con amabilidad si no hay ninguna en inglés.
- **STT:** Web Speech API donde exista (Chrome y Edge en la notebook). Detectar soporte y ofrecer un
  modo alternativo: grabar con MediaRecorder, escuchar el modelo, escucharse y autoevaluarse con
  caritas.
- **Evaluación:** el reconocedor tiende a "corregir" hacia la palabra probable, así que se combina
  distancia de texto, confianza del reconocedor y tolerancia para voces infantiles, todo calculado
  en código. Interfaz `PronunciationScorer` para reemplazarla más adelante.
- Nunca un puntaje numérico bajo ni rojo: solo Verde, Amarillo y Naranja suave, con un consejo
  concreto en español.

## 11. Seguridad, privacidad y contenido

- Cero datos personales en los pedidos a la IA. Los nombres propios del texto de la tarea se
  reemplazan por nombres ficticios **antes** de mandarlo y de guardarlo.
- La foto de la tarea no se guarda.
- Toda salida de IA pasa por una lista de verificación de contenido apto para niños; ante duda,
  contenido de respaldo.
- Contenido original: personajes y tramas propios, sin personajes con derechos de autor, marcas ni
  letras de canciones. Tono para primaria: sin violencia, miedo intenso, romance ni temas adultos.
- Proyecto de Supabase en región São Paulo (sa-east-1).

## 12. Diseño UX/UI

- Antes de diseñar, usar la skill `prompt-diseno`. Para accesibilidad, movimiento y textos, usar las
  skills del proyecto (`better-accessibility`, `accessible-animation`, `micro-interaction`,
  `svg-animation`, `gestures`, `better-writing`, `viewport-audit`, `state-machine`).
- Paleta de violetas, índigo, turquesa y amarillo cálido con alto contraste; tipografía redondeada.
- **Katy**, gata de tres colores en SVG propio, con 5 expresiones: contenta, pensando, confundida,
  celebrando y descansando. Celebra aciertos y anima en los errores.
- **Pensado primero para notebook:** contenido centrado con ancho cómodo de lectura, letra grande,
  todo usable con teclado (Enter para comprobar, Tab para moverse, foco visible). Botones de al
  menos 48 px para que también funcione en celular.
- Una sola acción clara por pantalla y un camino de estaciones visible.
- Sin notificaciones insistentes. Ayuda táctil primero, voz después y escritura al final; la ayuda
  aparece sola tras dos fallos seguidos o si se queda quieta.
- Inspiración en principios de Khan Academy Kids y Duolingo ABC (personaje guía, camino paso a
  paso), sin copiar personajes, ilustraciones ni interfaz.

## 13. Etapas del MVP

### Etapa 1 — Base, diseño y Katy

- Construí: proyecto Vite + React + TypeScript + Tailwind, shadcn/ui, Motion, tema (colores y
  tipografía), mapa de camino con estaciones, Katy con sus 5 expresiones y `.env.example`.
- Entregá: árbol de carpetas, lista de dependencias justificada y comandos.
- Aceptación: página de demo con los componentes y las expresiones de Katy; tests y build en verde;
  probada en notebook y en 375 px.

### Etapa 2 — Supabase, cuenta y publicación

- Decidido: el plan gratis de Supabase ya tiene sus 2 proyectos activos, así que KidSpeak vive en un
  esquema propio (`kidspeak`) dentro de un proyecto existente, con una lista de miembros permitidos.
  El repositorio es público (requisito de GitHub Pages gratis) y no contiene datos personales.
- Construí: esquema `kidspeak`, login con link mágico, tablas con RLS limitadas a los miembros,
  perfil de la alumna con modo adulto mínimo, repositorio `storage/` (Supabase + IndexedDB con cola
  offline) y workflow de GitHub Actions para tests y publicación en Pages.
- Aceptación: me logueo, cargo el perfil, se guarda en la nube y se ve desde otra máquina; sin
  internet la app sigue y sincroniza al volver; la app publicada en GitHub Pages funciona.

### Etapa 3 — Contenido base y servicios

- Construí: `knowledge/` con los 6 temas (regla, ejemplos, excepciones, errores típicos, trampas del
  español, nivel, prerrequisitos) y el grafo; conjugador determinista; esquemas Zod;
  `ai-provider.ts` con proveedor real y `FakeAIProvider`; script `generar-contenido` que genera el
  banco de ejercicios, las estrategias de Katy, los cuentos y los trabalenguas para revisar a mano.
- Aceptación: pruebas unitarias del conjugador, esquemas, grafo y repositorio; contenido generado y
  revisado por mí, guardado en el repo.

### Etapa 4 — De la tarea a la Misión

- Construí: Edge Function `leer-tarea` (caché, tope diario, reemplazo de nombres), compresión de la
  foto en el navegador, detección de tema y nivel con aviso según el perfil, Misión de 5 estaciones y
  los 3 tipos de ejercicio (usando primero el banco preparado y la IA solo si falta).
- Aceptación: con la IA falsa, test de punta a punta que sube una foto y completa una Misión; una
  prueba manual con IA real; repetir la misma tarea no gasta una segunda llamada.

### Etapa 5 — Cuento corto

- Construí: un cuento de 60 a 120 palabras por tema (del contenido preparado) con modo Leer (tocar o
  hacer clic en una palabra para ver su significado y escucharla) y modo Escuchar con resaltado
  karaoke y velocidad Tortuga y Normal, más 3 preguntas de comprensión.
- Aceptación: desde una Misión se abre, se lee y se escucha el cuento, sin llamar a la IA.

### Etapa 6 — Cuaderno de Errores con repaso espaciado

- Construí: registro automático de errores por estructura y palabra; cajas Leitner con intervalos
  configurables (1, 3, 7, 14 y 30 días): acierto sube de caja, fallo vuelve a la caja 1; botón
  Entrenamiento Rápido de 3 minutos con lo que toca hoy.
- Aceptación: pruebas unitarias de la lógica de cajas y fechas.

### Etapa 7 — Katy adaptativa

- Construí: botón de Katy en cada estación que abre un panel con "¿No entendí?" (con botones para
  ubicar qué parte: la regla, las palabras, el ejemplo o cómo armar la oración) y "Explicámelo de
  otra forma".
- Estrategias del contenido preparado (nunca repetir la misma seguida): analogía cotidiana, bloques
  de color, contraste con el español, ejemplo resuelto paso a paso y versión con audio.
- Reglas: si falla dos veces seguidas o se queda quieta, Katy ofrece ayuda sola; si agotó las
  estrategias, retrocede a un prerrequisito del grafo; guarda qué estrategia funcionó y la usa
  primero la próxima vez; cierre con caritas; respuestas de 2 a 3 oraciones con un ejemplo con audio.
- Aceptación: cada intento usa una estrategia distinta y el cuarto retrocede por el grafo; cero
  llamadas a la IA.

### Etapa 8 — Pronunciación liviana

- Construí: escuchar el modelo (Tortuga y Conejo), grabar con un botón grande, cada palabra en
  Verde, Amarillo o Naranja suave con un consejo; 3 o 4 trabalenguas originales como datos fijos;
  modo alternativo con caritas si el micrófono no funciona.
- Reglas: nunca puntaje bajo ni rojo; las palabras difíciles van al Cuaderno de Errores.
- Aceptación: funciona en Chrome y Edge de la notebook; el modo alternativo cubre los demás.

### Etapa 9 — Calidad y publicación final

- Construí: revisión de accesibilidad (teclado, foco, contraste, lector de pantalla), pruebas de
  extremo a extremo del flujo principal, manejo de errores de IA y de red, y revisión de los límites
  de uso.
- Aceptación: CI en verde, app publicada funcionando en la notebook de la alumna y en un celular.

## 14. Hoja de ruta futura (NO construir en el MVP)

Ideas del prompt v2 para después de que la alumna use el MVP unas semanas, en orden tentativo:

- Rincón de Cuentos completo: trabalenguas por velocidad, frases absurdas, rimas, adivinanzas,
  diálogos y cuento a elección.
- Vocabulario con tarjetas, falsos amigos y repaso espaciado propio.
- Laboratorio de la oración (partes y orden) y Transformador de Oraciones.
- Tiempos verbales completos con líneas de tiempo y juego "¿Qué ayudante necesito?".
- Expresión oral con roleplay y "Mi presentación".
- Fundamentos (phonics, números, la hora, ortografía y puntuación) y comunicación en contexto.
- "Preguntale al Profe" con preguntas libres acotadas a la base de conocimiento.
- Test diagnóstico, ruta personalizada, quizzes e insignias.
- Modo adulto completo: resumen semanal y hojas imprimibles.
- Bandas de edad, fuente para dislexia y PWA instalable con contenido offline.
- Métricas pedagógicas locales y botón "Reportar un error".

## 15. Primera instrucción

Comenzá con la Etapa 1: proponé el árbol de carpetas, la lista de dependencias (justificando cada
una) y los comandos iniciales. No escribas código de las etapas siguientes hasta que yo lo confirme.
