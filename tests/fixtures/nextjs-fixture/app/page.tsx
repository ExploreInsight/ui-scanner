// ** import types
import type { Metadata } from "next"

// ** import lib
import { ProductCard } from "./components/ProductCard"
import { PageHeader } from "./components/PageHeader"
import { PrimaryButton } from "./components/PrimaryButton"

export const metadata: Metadata = {
  title: "UI Scanner Next.js Fixture",
  description: "Dev fixture for the UI Scanner V2 React bridge spike.",
}

export default function Page(): JSX.Element {
  return (
    <main style={{ padding: "24px", fontFamily: "system-ui" }}>
      <PageHeader title="Catalog" subtitle="Browse products" />
      <ProductCard
        name="Widget"
        description="A high-quality widget."
        onAction={() => undefined}
      />
      <PrimaryButton label="Buy" onClick={() => undefined} />
    </main>
  )
}
