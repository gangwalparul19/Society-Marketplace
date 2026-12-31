import { useEffect, useRef, useState, type RefObject } from 'react'

const reducedQuery = '(prefers-reduced-motion: reduce)'

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => matchMedia(reducedQuery).matches)
  useEffect(() => {
    const media = matchMedia(reducedQuery)
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}

/** True once the element has scrolled into view. */
export function useSeenOnScreen<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  // Without the observer (old browsers, tests) content is simply shown.
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const element = ref.current
    if (seen || !element) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true)
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [seen])
  return [ref, seen]
}

/** Adds the "paused" class while the element is off screen, so loops don't run unseen. */
export function usePauseOffscreen<T extends Element>(): RefObject<T | null> {
  const ref = useRef<T>(null)
  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => element.classList.toggle('paused', !entry.isIntersecting))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return ref
}
