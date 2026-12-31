import { useEffect } from 'react'
import { appConfig } from '../config'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${appConfig.appName}` : `${appConfig.appName} · ${appConfig.tagline}`
  }, [title])
}
