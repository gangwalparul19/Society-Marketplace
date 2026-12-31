// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import config from '../app.config.json'

const root = fileURLToPath(new URL('..', import.meta.url))
const checked = [
  'src',
  'tests',
  'e2e',
  'scripts',
  'public',
  'functions',
  'supabase',
  'index.html',
  'vite.config.ts',
  'playwright.config.ts',
  'package.json',
]
const textFile = /\.(tsx?|[cm]?js|json|html|css|svg|sql|txt|webmanifest)$/

function textFilesUnder(entry: string): string[] {
  if (statSync(entry).isFile()) return textFile.test(entry) ? [entry] : []
  return readdirSync(entry).flatMap((name) => textFilesUnder(path.join(entry, name)))
}

const spellings = [
  config.appName,
  config.appName.replace(/\s+/g, ''),
  config.appName.replace(/\s+/g, '-'),
  config.appName.replace(/\s+/g, '_'),
  config.shortName,
  config.domain,
].map((value) => value.toLowerCase())

describe('rebranding', () => {
  it('keeps the app name and domain only in app.config.json', () => {
    const offenders = checked
      .flatMap((entry) => textFilesUnder(path.join(root, entry)))
      .flatMap((file) => {
        const text = readFileSync(file, 'utf8').toLowerCase()
        return spellings
          .filter((spelling) => text.includes(spelling))
          .map((spelling) => `${path.relative(root, file)} contains "${spelling}"`)
      })

    expect(offenders).toEqual([])
  })
})
