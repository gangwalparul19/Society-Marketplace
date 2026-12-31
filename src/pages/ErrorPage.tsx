import { RefreshCw, TriangleAlert } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'

/** Shown in place of a screen that crashed. Plain links and reloads, so it works whatever broke. */
export function ErrorPage() {
  return (
    <div className="mx-auto max-w-md px-4 pt-4">
      <EmptyState icon={TriangleAlert} title="Something went wrong" text="Reload the page. If it keeps happening, tell us.">
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn btn-primary cursor-pointer" onClick={() => location.reload()}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Reload
          </button>
          <a href="/" className="btn btn-outline">
            Go to Today
          </a>
        </div>
      </EmptyState>
    </div>
  )
}
