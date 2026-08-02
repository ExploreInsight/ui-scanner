import type { ReactNode } from "react"

export function PrimaryButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}): ReactNode {
  return (
    <button type="button" className="primary-button" onClick={onClick}>
      {label}
    </button>
  )
}
