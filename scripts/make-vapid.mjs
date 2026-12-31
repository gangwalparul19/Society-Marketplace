// Makes the keys for phone notifications. Run once (`npm run vapid`): new keys would cut off
// everyone who has already turned notifications on.
import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import webpush from 'web-push'

const config = JSON.parse(await readFile(new URL('../app.config.json', import.meta.url), 'utf8'))
const { publicKey, privateKey } = webpush.generateVAPIDKeys()

const secrets = `# Secrets: never commit this file. Keep a copy somewhere safe.
# Paste these four into Supabase -> Edge Functions -> Secrets.
VAPID_PUBLIC_KEY=${publicKey}
VAPID_PRIVATE_KEY=${privateKey}
VAPID_SUBJECT=mailto:${config.support.email}
PUSH_SECRET=${randomBytes(32).toString('base64url')}
`

try {
  // "wx" refuses to replace a file that is already there.
  await writeFile(new URL('../.env.push.local', import.meta.url), secrets, { flag: 'wx' })
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('.env.push.local already exists, so the keys were left as they are.')
  process.exit(0)
}

const local = new URL('../.env.local', import.meta.url)
const existing = await readFile(local, 'utf8').catch(() => '')
const line = `VITE_VAPID_PUBLIC_KEY=${publicKey}\n`
const updated = /^VITE_VAPID_PUBLIC_KEY=.*\n?/m.test(existing)
  ? existing.replace(/^VITE_VAPID_PUBLIC_KEY=.*\n?/m, line)
  : `${existing}${existing && !existing.endsWith('\n') ? '\n' : ''}${line}`
await writeFile(local, updated)

console.log('Secrets are in .env.push.local. The public key was added to .env.local.')
