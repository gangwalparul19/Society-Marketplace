// The Deno entry point. What it does is in handler.ts, which the tests run. SETUP.md says how to deploy it.
import webpush from 'npm:web-push@3.6.7'
import { deliver } from './handler.ts'

declare const Deno: {
  serve(handler: (request: Request) => Promise<Response>): void
  env: { get(name: string): string | undefined }
}

const env = (name: string) => Deno.env.get(name) ?? ''
const secretKeys = env('SUPABASE_SECRET_KEYS')

Deno.serve((request) =>
  deliver(request, {
    url: env('SUPABASE_URL'),
    serviceKey: (secretKeys && JSON.parse(secretKeys).default) || env('SUPABASE_SERVICE_ROLE_KEY'),
    secret: env('PUSH_SECRET'),
    seal: (device, message) =>
      webpush.generateRequestDetails(device, message, {
        vapidDetails: {
          subject: env('VAPID_SUBJECT'),
          publicKey: env('VAPID_PUBLIC_KEY'),
          privateKey: env('VAPID_PRIVATE_KEY'),
        },
        // Held for a day if the phone is off, and delivered at once even when it is dozing.
        TTL: 86_400,
        urgency: 'high',
      }),
  }),
)
