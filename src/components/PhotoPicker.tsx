import { ArrowLeft, ImagePlus, LoaderCircle, X } from 'lucide-react'
import { useState, type Dispatch, type SetStateAction } from 'react'
import type { DraftImage } from '../data/types'
import { dataUrl, preparePhoto } from '../lib/photos'
import { MAX_PHOTOS } from '../lib/validate'
import { useToast } from './toast-context'

const small = 'btn absolute size-9 min-h-9 cursor-pointer rounded-full bg-white p-0 text-stone-900 shadow-lg'

/** Up to five photos. The first is the cover; the arrow moves a photo towards the front. */
export function PhotoPicker({
  photos,
  onChange,
}: {
  photos: DraftImage[]
  onChange: Dispatch<SetStateAction<DraftImage[]>>
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const add = async (files: File[]) => {
    const room = MAX_PHOTOS - photos.length
    if (files.length > room) toast(`A listing can have ${MAX_PHOTOS} photos`, 'error')
    setBusy(true)
    try {
      const added: DraftImage[] = []
      // One at a time, to go easy on an old phone's memory.
      for (const file of files.slice(0, room)) {
        const prepared = await preparePhoto(file)
        added.push({ kind: 'new', ...prepared, url: await dataUrl(prepared.thumb) })
      }
      onChange((current) => [...current, ...added].slice(0, MAX_PHOTOS))
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't add that photo", 'error')
    } finally {
      setBusy(false)
    }
  }

  const move = (index: number) =>
    onChange((current) => {
      const next = [...current]
      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
      return next
    })

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-extrabold">
        Photos <span className="text-muted font-semibold">({photos.length} of {MAX_PHOTOS})</span>
      </legend>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3">
        {photos.map((photo, index) => {
          const src = photo.kind === 'saved' ? photo.image.thumb : photo.url
          return (
            <li key={src} className="pop relative aspect-square overflow-hidden rounded-2xl">
              <img src={src} alt={`Photo ${index + 1}`} className="size-full object-cover" />
              {index === 0 && (
                <span className="absolute bottom-1.5 left-1.5 rounded-lg bg-black/75 px-2 py-1 text-[11px] leading-none font-bold text-white">
                  Cover
                </span>
              )}
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                className={`${small} top-1 right-1`}
                onClick={() => onChange((current) => current.filter((_, other) => other !== index))}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
              {index > 0 && (
                <button type="button" aria-label={`Move photo ${index + 1} earlier`} className={`${small} top-1 left-1`} onClick={() => move(index)}>
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </button>
              )}
            </li>
          )
        })}
        {photos.length < MAX_PHOTOS && (
          <li className="aspect-square">
            <label className="border-brand text-brand-ink bg-brand-soft flex size-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed text-center text-xs font-bold has-focus-visible:outline-2">
              {busy ? (
                <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="size-6" aria-hidden="true" />
              )}
              {busy ? 'Adding…' : 'Add photos'}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={busy}
                className="sr-only"
                onChange={(event) => {
                  const files = [...(event.target.files ?? [])]
                  // Cleared, so picking the same photo again still counts as a change.
                  event.target.value = ''
                  void add(files)
                }}
              />
            </label>
          </li>
        )}
      </ul>
    </fieldset>
  )
}
