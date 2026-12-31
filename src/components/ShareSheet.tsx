import { Link2, MessageCircle, MoreHorizontal } from 'lucide-react'
import type { ListingImage } from '../data/types'
import { type ShareContent, whatsappShareUrl } from '../lib/share'
import { Photo } from './Photo'
import { Sheet } from './Sheet'
import { useToast } from './toast-context'

export function ShareSheet({
  open,
  onClose,
  content,
  image,
}: {
  open: boolean
  onClose: () => void
  content: ShareContent
  image?: ListingImage
}) {
  const toast = useToast()
  // The address the person is on, so links work on any domain the app is served from.
  const url = location.origin + content.path
  const canShare = typeof navigator.share === 'function'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copied')
      onClose()
    } catch {
      // Clipboard access is refused on plain http, for example over Wi-Fi during testing.
      toast("Couldn't copy. Press and hold the link to copy it.", 'error')
    }
  }

  const more = async () => {
    try {
      await navigator.share({ title: content.title, text: content.text, url })
      onClose()
    } catch (error) {
      // Closing the phone's share menu rejects with AbortError, which is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast("Couldn't share this link", 'error')
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Share">
      <div className="card mb-3 flex items-center gap-3 p-2.5">
        {image && <Photo image={image} sizes="64px" className="size-16 shrink-0 rounded-xl" />}
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm font-bold">{content.text}</p>
          <p className="text-muted mt-0.5 text-xs break-all select-all">{url}</p>
        </div>
      </div>
      <div className="grid gap-2">
        <a
          href={whatsappShareUrl(`${content.text}\n${url}`)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className="btn btn-primary min-h-13 w-full text-base"
        >
          <MessageCircle className="size-5" aria-hidden="true" />
          Send on WhatsApp
        </a>
        <div className={`grid gap-2 ${canShare ? 'grid-cols-2' : ''}`}>
          <button type="button" className="btn btn-outline min-h-12 cursor-pointer" onClick={copy}>
            <Link2 className="size-4" aria-hidden="true" />
            Copy link
          </button>
          {canShare && (
            <button type="button" className="btn btn-outline min-h-12 cursor-pointer" onClick={more}>
              <MoreHorizontal className="size-4" aria-hidden="true" />
              More apps
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}
