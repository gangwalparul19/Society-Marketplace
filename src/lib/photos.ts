/*
 * Shrinks a chosen photo on the device before it goes anywhere. Redrawing it also drops the
 * camera's details, including where it was taken. JPEG, because every browser can write it.
 */
export interface PreparedPhoto {
  full: Blob
  thumb: Blob
}

async function draw(bitmap: ImageBitmap, longestSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')!
  // JPEG has no transparency, so see-through parts become white rather than black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not read that photo'))), 'image/jpeg', quality),
  )
}

export async function preparePhoto(file: Blob): Promise<PreparedPhoto> {
  // Turns phone photos the right way up.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('That file is not a photo this phone can read')
  })
  try {
    return { full: await draw(bitmap, 1280, 0.76), thumb: await draw(bitmap, 480, 0.72) }
  } finally {
    bitmap.close()
  }
}

export function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read that photo'))
    reader.readAsDataURL(blob)
  })
}
