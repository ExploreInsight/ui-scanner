import { PageHeader } from "./components/PageHeader"
import { ProductCard } from "./components/ProductCard"
import { PrimaryButton } from "./components/PrimaryButton"

export function App() {
  return (
    <div className="app">
      <PageHeader title="Catalog" subtitle="Browse products" />
      <div className="grid">
        <ProductCard
          name="Widget"
          description="A high-quality widget."
          onAction={() => {
            /* intentional no-op for fixture */
          }}
        />
        <ProductCard
          name="Gizmo"
          description="An even better gizmo."
          onAction={() => {
            /* intentional no-op for fixture */
          }}
        />
      </div>
    </div>
  )
}
