// Makes close-ups of some sample pictures, so the preview can show several photos per listing.
// Uses the installed Chrome to draw them, so no image library is needed.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const photos = fileURLToPath(new URL('../public/photos/', import.meta.url))

// Each close-up: where to centre (as a share of width and height) and how far to zoom in.
const closeUps = {
  thali: [[0.3, 0.65, 1.9], [0.72, 0.28, 2]],
  biryani: [[0.35, 0.4, 1.8], [0.65, 0.68, 2.1]],
  cake: [[0.55, 0.35, 1.7], [0.4, 0.65, 2]],
  modak: [[0.5, 0.45, 1.8]],
  kurta: [[0.5, 0.35, 2]],
  bicycle: [[0.55, 0.4, 1.8]],
}

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()

for (const [name, crops] of Object.entries(closeUps)) {
  const source = `data:image/webp;base64,${(await readFile(`${photos}${name}.webp`)).toString('base64')}`
  for (const [index, [x, y, zoom]] of crops.entries()) {
    for (const [suffix, width] of [['', 800], ['-480', 480]]) {
      const data = await page.evaluate(
        async ({ source, x, y, zoom, width }) => {
          const image = new Image()
          image.src = source
          await image.decode()
          const cropWidth = image.naturalWidth / zoom
          const cropHeight = image.naturalHeight / zoom
          const clamp = (value, max) => Math.min(Math.max(value, 0), max)
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = Math.round((width * cropHeight) / cropWidth)
          canvas.getContext('2d').drawImage(
            image,
            clamp(x * image.naturalWidth - cropWidth / 2, image.naturalWidth - cropWidth),
            clamp(y * image.naturalHeight - cropHeight / 2, image.naturalHeight - cropHeight),
            cropWidth,
            cropHeight,
            0,
            0,
            canvas.width,
            canvas.height,
          )
          return canvas.toDataURL('image/webp', 0.76).split(',')[1]
        },
        { source, x, y, zoom, width },
      )
      await writeFile(`${photos}${name}-${index + 2}${suffix}.webp`, Buffer.from(data, 'base64'))
    }
  }
}

await browser.close()
console.log('close-ups written to public/photos/')
