import { useEffect, useSyncExternalStore } from 'react'
import { appConfig } from '../config'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${appConfig.appName}` : `${appConfig.appName} · ${appConfig.tagline}`
  }, [title])
}

/** The same width as Tailwind's `lg:`, so the two agree on what counts as a laptop. */
const desktopQuery = '(min-width: 1024px)'

function watchDesktop(onChange: () => void) {
  const media = matchMedia(desktopQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** True on laptop-sized screens, which get a website layout instead of the app one. */
export function useDesktop(): boolean {
  return useSyncExternalStore(watchDesktop, () => matchMedia(desktopQuery).matches)
}
