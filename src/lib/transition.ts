/**
 * Marks the tapped picture so it grows into the listing page (View Transitions API).
 * Only one element may carry the name, so every other picture is cleared first.
 */
export function markPhoto(tapped: Element) {
  document.querySelectorAll<HTMLElement>('[data-photo]').forEach((element) => {
    element.style.viewTransitionName = 'none'
  })
  const photo = tapped.querySelector<HTMLElement>('[data-photo]')
  if (photo) photo.style.viewTransitionName = 'listing-photo'
}
