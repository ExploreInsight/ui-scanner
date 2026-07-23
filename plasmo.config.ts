import { defineConfig } from "plasmo"

export default defineConfig({
  manifest: {
    name: "UI Audit",
    description: "Audit React UIs against design rules and generate AI-ready reports",
    permissions: ["activeTab", "storage"],
  },
})
