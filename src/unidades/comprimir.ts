// Achica las fotos en el navegador antes de subirlas: lado mayor 1600 px, JPEG 0,8.
// Así pesan poco (unos cientos de KB) y la IA las lee igual de bien. La foto no se guarda.

export const LADO_MAYOR = 1600

/** Medidas finales manteniendo la proporción, sin agrandar nunca. */
export function medidas(ancho: number, alto: number, lado = LADO_MAYOR): { ancho: number; alto: number } {
  const escala = Math.min(1, lado / Math.max(ancho, alto))
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) }
}

/** Devuelve el JPEG en base64 (sin el prefijo data:). Falla si el navegador no puede abrir la imagen. */
export async function comprimirFoto(archivo: Blob): Promise<string> {
  const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  const { ancho, alto } = medidas(imagen.width, imagen.height)
  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const ctx = lienzo.getContext('2d')
  if (!ctx) throw new Error('Sin canvas')
  // Fondo blanco: las capturas con transparencia quedarían negras en JPEG.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ancho, alto)
  ctx.drawImage(imagen, 0, 0, ancho, alto)
  imagen.close()
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.8))
  if (!blob) throw new Error('No se pudo comprimir')
  const datos = new Uint8Array(await blob.arrayBuffer())
  let binario = ''
  for (let i = 0; i < datos.length; i += 0x8000) binario += String.fromCharCode(...datos.subarray(i, i + 0x8000))
  return btoa(binario)
}
