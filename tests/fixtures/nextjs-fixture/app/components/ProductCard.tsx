import type { ReactNode } from "react"

import { PrimaryButton } from "./PrimaryButton"

export function ProductCard({
  name,
  description,
  onAction,
}: {
  name: string
  description: string
  onAction: () => void
}): ReactNode {
  return (
    <article className="product-card">
      <h3>{name}</h3>
      <p>{description}</p>
      <PrimaryButton label={`Buy ${name}`} onClick={onAction} />
    </article>
  )
}
