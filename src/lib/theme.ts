import { appConfig } from '../config'

export type ThemeChoice = 'system' | 'light' | 'dark'

const KEY = 'theme'

export function getThemeChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme(choice: ThemeChoice) {
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  // Colours the phone's status bar to match the page.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? appConfig.theme.backgroundDark : appConfig.theme.backgroundLight)
}

export function saveThemeChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    // Storage can be blocked; the choice then lasts for this visit only.
  }
  applyTheme(choice)
}
