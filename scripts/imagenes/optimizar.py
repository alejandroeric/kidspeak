"""Copia a la app versiones livianas (WebP, del tamaño justo) de los dibujos de imagenes/.

Se corre a mano cuando cambia o se suma un dibujo:  python scripts/imagenes/optimizar.py
Solo copia lo que está en la lista: nunca imágenes con datos personales.
"""
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
ORIGEN = RAIZ / "imagenes"
DESTINO = RAIZ / "public" / "img"

EST = "estaciones de la mision"
KATY = "katy expresiones"

# (archivo de origen, archivo de destino, ancho en px)
LISTA = [
    # Pines del camino (se ven de ~110 px; el doble para pantallas nítidas)
    *[(f"{EST}/pin_{n}.png", f"pines/{d}.webp", 240) for n, d in [
        ("explorar", "explora"), ("mirar", "mira"), ("practica_ayuda", "practica"),
        ("proba_sola", "proba"), ("repaso", "repaso"), ("volve_tarea", "tarea"),
    ]],
    # Fondos de cada estación (cabecera de la hoja)
    *[(f"{EST}/{o}.jpg", f"estaciones/{d}.webp", 1200) for o, d in [
        ("explorar_con_fondo", "explora"), ("mirar_con_fondo", "mira"), ("practica_con_ayuda_fondo", "practica"),
        ("proba_sola_con_fondo", "proba"), ("repaso_con_fondo", "repaso"), ("volve_a_tu_tarea_con_fondo", "tarea"),
    ]],
    # Katy: las expresiones que usa la app (se ven hasta ~200 px)
    *[(f"{KATY}/katy_{e}.png", f"katy/{e}.webp", 400) for e in
      ["contenta", "pensando", "confundida", "celebrando", "descansando"]],
    # Vichu, la amiga pingüina que dice el inglés: quieta y saludando (mientras habla)
    ("amigos de katy/amigo_pinguino.png", "amigos/vichu.webp", 300),
    ("amigos de katy/mov_pinguino_saluda.png", "amigos/vichu-habla.webp", 300),
    ("amigos de katy/amigo_osito.png", "amigos/osito.webp", 300),
]


def main() -> None:
    total = 0
    for origen, destino, ancho in LISTA:
        imagen = Image.open(ORIGEN / origen)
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
