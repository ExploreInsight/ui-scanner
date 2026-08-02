import type { ReactNode } from "react"

export function PageHeader({
  title,
  subtitle,
}: {
  title: string
  subtitle: string
}): ReactNode {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  )
}
