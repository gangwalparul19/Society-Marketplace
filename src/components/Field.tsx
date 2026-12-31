/* The form pieces shared by the seller, listing and order forms. */
import type { InputHTMLAttributes, ReactNode } from 'react'

export const inputClass = 'bg-surface border-line min-h-12 w-full rounded-2xl border px-4 text-base'

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-extrabold">{label}</span>
      <input type="text" {...input} className={inputClass} />
      {hint && <span className="text-muted mt-1 block text-xs">{hint}</span>}
    </label>
  )
}

/** One of a few, as a row of buttons. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T | undefined
  options: { value: T; label: ReactNode }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-extrabold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`btn cursor-pointer px-3.5 ${value === option.value ? 'btn-selected' : 'btn-outline'}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function FormError({ children }: { children: string }) {
  return children ? (
    <p role="alert" className="pop rounded-2xl border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm font-bold text-red-700 dark:text-red-400">
      {children}
    </p>
  ) : null
}
