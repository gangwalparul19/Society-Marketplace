import { MapPinOff } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { useDocumentTitle } from '../lib/hooks'

export function NotFoundPage() {
  useDocumentTitle('Page not found')

  return (
    <div className="pt-4">
      <EmptyState icon={MapPinOff} title="Page not found" text="That address doesn't match anything here.">
        <Link to="/" viewTransition className="btn btn-primary">
          Go to Today
        </Link>
      </EmptyState>
    </div>
  )
}
