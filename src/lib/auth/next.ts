/** Where to go after signing in. Only paths inside this app; anything else could lead to another site. */
export function safeNext(value: string | null): string {
  if (!value?.startsWith('/')) return '/'
  const url = new URL(value, location.origin)
  // "//host" is read by browsers as another site, and returning to sign-in would loop.
  if (url.origin !== location.origin || url.pathname.startsWith('//') || url.pathname === '/sign-in') return '/'
  return url.pathname + url.search + url.hash
}

export const signInPath = (next: string) =>
  safeNext(next) === '/' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(next)}`
