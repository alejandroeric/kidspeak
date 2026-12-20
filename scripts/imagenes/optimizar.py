"""Copia a la app versiones livianas (WebP, del tamaño justo) de los dibujos de imagenes/.

Se corre a mano cuando cambia o se suma un dibujo:  python scripts/imagenes/optimizar.py
Solo copia lo que está en la lista: nunca imágenes con datos personales.
"""
import re
from pathlib import Path

from PIL import Image, ImageChops

RAIZ = Path(__file__).resolve().parents[2]
ORIGEN = RAIZ / "imagenes"
DESTINO = RAIZ / "public" / "img"

EST = "estaciones de la mision"
KATY = "katy expresiones"
AMIGOS = "amigos de katy"

# (archivo de origen, archivo de destino, ancho en px)
LISTA = [
    # Pines del camino (se ven de ~110 px; el doble para pantallas nítidas)
    *[(f"{EST}/pin_{n}.png", f"pines/{d}.webp", 240) for n, d in [
        ("explorar", "explora"), ("mirar", "mira"), ("practica_ayuda", "practica"),
        ("proba_sola", "proba"), ("repaso", "repaso"), ("volve_tarea", "tarea"), ("cuento_transparente", "cuento"),
    ]],
    # Fondos de cada estación (cabecera de la hoja)
    *[(f"{EST}/{o}.jpg", f"estaciones/{d}.webp", 1200) for o, d in [
        ("explorar_con_fondo", "explora"), ("mirar y escuchar_confondo", "mira"), ("practica_con_ayuda_fondo", "practica"),
        ("proba_sola_con_fondo", "proba"), ("repaso_con_fondo", "repaso"), ("volve_a_tu_tarea_con_fondo", "tarea"),
        ("cuento_confondo", "cuento"),
    ]],
    # Katy: las expresiones que usa la app (se ven hasta ~200 px)
    *[(f"{KATY}/katy_{e}.png", f"katy/{e}.webp", 400) for e in
      ["contenta", "pensando", "confundida", "celebrando", "descansando"]],
    # Vichu, la amiga pingüina que dice el inglés: quieta y saludando (mientras habla)
    ("amigos de katy/amigo_pinguino.png", "amigos/vichu.webp", 300),
    ("amigos de katy/mov_pinguino_saluda.png", "amigos/vichu-habla.webp", 300),
    ("amigos de katy/amigo_osito.png", "amigos/osito.webp", 300),
    # Escenas de los cuentos preparados
    *[(f"cuento/katy_{o}.jpg", f"cuentos/{d}.webp", 1200) for o, d in [
        ("sorpresa_jardin", "to-be"), ("pinguino_playa", "present-simple"), ("picnic", "have-got"),
        ("escenario", "can"), ("living", "preposiciones"), ("granja", "plurales"),
    ]],
]

# Los stickers del álbum: los que nombra el catálogo de la app (src/stickers/catalogo.ts).
CATALOGO = (RAIZ / "src" / "stickers" / "catalogo.ts").read_text(encoding="utf-8")
STICKERS = [(f"katy stickers/{i}.png", f"stickers/{i}.webp", 360) for i in re.findall(r"id: '([^']+)'", CATALOGO)]

# Como LISTA, pero a estos dibujos les quedó fondo o borde magenta: se limpian y, los grupos, se recortan.
LISTA_CON_MAGENTA = [
    *[(f"{KATY}/katy_{o}.png", f"katy/{d}.webp", 400) for o, d in [
        ("animando_pompones", "animando"), ("escuchando2_transparente", "escuchando"),
        ("estudiosa_t", "estudiosa"), ("maestra (1)", "maestra"),
    ]],
    # Los amigos saludando, en las tarjetas de temas
    *[(f"{AMIGOS}/mov_{a}_saluda.png", f"amigos/{a}-saluda.webp", 200) for a in
      ["conejita", "osito", "perrito", "ranita", "zorrito"]],
    (f"{AMIGOS}/amigos_saltando.png", "amigos/grupo-salta.webp", 800),
    (f"{AMIGOS}/amigos_saludando.png", "amigos/grupo-saluda.webp", 1000),
]


# Cuánto magenta tiene que tener un píxel para empezar a volverse transparente, y para serlo del todo.
MAGENTA_DESDE, MAGENTA_HASTA = 60, 160


def sin_fondo_magenta(imagen: Image.Image, hasta: int = MAGENTA_HASTA) -> Image.Image:
    """Algunos dibujos llegan sin transparencia, sobre fondo magenta: lo vuelve transparente.

    "Magenta" es cuánto le ganan el rojo y el azul al verde. Ningún color de los dibujos (dorado,
    verde, azul noche, rojo de los hongos) lo tiene alto. En el borde se le baja el magenta que
    quedó pegado, para que no aparezca un halo rosa.
    """
    r, g, b = imagen.convert("RGB").split()
    magenta = ImageChops.subtract(ImageChops.darker(r, b), g)
    paso = 255 / (hasta - MAGENTA_DESDE)
    alfa = magenta.point(lambda m: 255 - max(0, min(255, round((m - MAGENTA_DESDE) * paso))))
    tope = g.point(lambda v: min(255, v + MAGENTA_DESDE))
    limpio = Image.merge("RGB", (ImageChops.darker(r, tope), g, ImageChops.darker(b, tope)))
    borde = alfa.point(lambda a: 255 if a < 255 else 0)
    resultado = Image.composite(limpio, imagen.convert("RGB"), borde)
    resultado.putalpha(alfa)
    return resultado


def limpiar_magenta(imagen: Image.Image) -> Image.Image:
    """Saca el magenta de un dibujo que ya trae algo de transparencia, sin perder la que tenía."""
    limpia = sin_fondo_magenta(imagen, hasta=130)  # estos fondos son un magenta menos puro
    if imagen.mode == "RGBA" and imagen.getpixel((2, 2))[3] == 0:
        limpia.putalpha(ImageChops.darker(limpia.getchannel("A"), imagen.getchannel("A")))
    return limpia


def es_fondo_magenta(imagen: Image.Image) -> bool:
    """Con la esquina magenta (opaca o semitransparente): si es totalmente transparente, no."""
    if imagen.mode == "RGBA" and imagen.getpixel((2, 2))[3] == 0:
        return False
    r, g, b = imagen.convert("RGB").getpixel((2, 2))
    return min(r, b) - g > MAGENTA_HASTA


def main() -> None:
    total = 0
    for origen, destino, ancho in [*LISTA, *LISTA_CON_MAGENTA, *STICKERS]:
        imagen = Image.open(ORIGEN / origen)
        if (origen, destino, ancho) in LISTA_CON_MAGENTA:
            imagen = limpiar_magenta(imagen)
            if "grupo" in destino:
                imagen = imagen.crop(imagen.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())
        elif es_fondo_magenta(imagen):
            imagen = limpiar_magenta(imagen) if imagen.mode == "RGBA" else sin_fondo_magenta(imagen)
        if imagen.width > ancho:
            imagen = imagen.resize((ancho, round(imagen.height * ancho / imagen.width)), Image.LANCZOS)
        salida = DESTINO / destino
        salida.parent.mkdir(parents=True, exist_ok=True)
        imagen.save(salida, "WEBP", quality=80, method=6)
        total += salida.stat().st_size
        print(f"{destino}: {imagen.width}x{imagen.height}, {salida.stat().st_size // 1024} KB")
    print(f"Total: {total // 1024} KB")


if __name__ == "__main__":
    main()
