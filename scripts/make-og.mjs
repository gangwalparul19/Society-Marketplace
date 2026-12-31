// Makes the 1200x630 JPEG that chat apps show for a shared link, one for each sample picture.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = fileURLToPath(new URL('..', import.meta.url))
const source = `${root}public/photos/`
const target = `${root}public/og/`

const names = (await readdir(source)).filter((file) => file.endsWith('.webp') && !file.endsWith('-480.webp'))
await mkdir(target, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })

try {
  const page = await browser.newPage()
  for (const file of names) {
    const data = (await readFile(source + file)).toString('base64')
    const jpeg = await page.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/webp;base64,${data}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 })
      // Fill the frame and crop what overflows, keeping the middle.
      const scale = Math.max(canvas.width / image.width, canvas.height / image.height)
      const width = image.width * scale
      const height = image.height * scale
      canvas
        .getContext('2d')
        .drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
      return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
    }, data)
    const bytes = Buffer.from(jpeg, 'base64')
    await writeFile(target + file.replace('.webp', '.jpg'), bytes)
    console.log(`${file.replace('.webp', '.jpg')} ${Math.round(bytes.length / 1024)} KB`)
  }
} finally {
  await browser.close()
}
