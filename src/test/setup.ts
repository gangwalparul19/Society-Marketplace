import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'
import { resetMarket } from '../data/repository'

// The first screen of a test file loads the app cold. With every suite running at once (the
// database suites start Postgres), that can take longer than the default one second.
configure({ asyncUtilTimeout: 4000 })

// Tests that run in Node (for example tests/brand.test.ts) have no window to prepare.
if (typeof window !== 'undefined') {
  // jsdom sizes itself like a small laptop. Tests take the phone layout unless they say otherwise
  // (see layout.test.tsx), so no media query matches by default.
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList
  // jsdom lacks these browser APIs.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  window.scrollTo = () => {}

  afterEach(() => {
    cleanup()
    resetMarket()
    localStorage.clear()
    document.documentElement.className = ''
  })
}
