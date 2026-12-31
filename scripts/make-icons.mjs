// Draws the app icons (an original shopfront) in the theme colours from app.config.json.
// Run `npm run icons` after changing those colours.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const config = JSON.parse(await readFile(new URL('../app.config.json', import.meta.url), 'utf8'))
const { primary, accent } = config.theme
const publicDir = fileURLToPath(new URL('../public/', import.meta.url))

// Five awning stripes, each with a scalloped edge. Everything stays inside the maskable safe zone.
const awning = [0, 1, 2, 3, 4]
  .map((i) => {
    const color = i % 2 === 0 ? '#ffffff' : '#ded5ff'
    const top = 150 + i * 42.4
    const bottom = 106 + i * 60
    return `<path d="M${top} 128h42.4L${bottom + 60} 216a30 30 0 0 1-60 0Z" fill="${color}"/>`
  })
  .join('')

const shop = `
  <path d="M140 262h232v106a22 22 0 0 1-22 22H162a22 22 0 0 1-22-22Z" fill="#fff"/>
  <path d="M230 390v-66a32 32 0 0 1 64 0v66Z" fill="${accent}"/>
  <rect x="164" y="292" width="42" height="42" rx="8" fill="${primary}"/>
  <rect x="318" y="292" width="30" height="42" rx="8" fill="${primary}"/>
`

const icon = (radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${primary}"/><stop offset="1" stop-color="${accent}"/></linearGradient><rect width="512" height="512" rx="${radius}" fill="url(#bg)"/>${awning}${shop}</svg>`

await mkdir(`${publicDir}icons`, { recursive: true })
await writeFile(`${publicDir}favicon.svg`, icon(112))

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
for (const [file, size, radius] of [
  ['icon-192.png', 192, 112],
  ['icon-512.png', 512, 112],
  // Android and iOS cut their own shape out of these, so they fill the square.
  ['maskable-512.png', 512, 0],
  ['apple-touch-icon.png', 180, 0],
]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${icon(radius)}`,
  )
  await page.screenshot({ path: `${publicDir}icons/${file}`, omitBackground: true })
}
// The mark in Android's status bar beside a notification. Only its shape is used, so it is
// plain white on nothing, with the door left open.
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="96 98 320 320">${awning.replaceAll('#ded5ff', '#ffffff')}<path d="M140 262h232v106a22 22 0 0 1-22 22h-56v-66a32 32 0 0 0-64 0v66h-68a22 22 0 0 1-22-22Z" fill="#fff"/></svg>`
await page.setViewportSize({ width: 96, height: 96 })
await page.setContent(`<style>*{margin:0}svg{display:block;width:96px;height:96px}</style>${badge}`)
await page.screenshot({ path: `${publicDir}icons/badge-96.png`, omitBackground: true })
await browser.close()
console.log('Icons written to public/')
