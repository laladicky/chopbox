import path from "path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite" // <-- Add this import

function vendorChunk(id) {
  if (!id.includes("node_modules")) return undefined

  if (
    id.includes("node_modules/react/") ||
    id.includes("node_modules/react-dom/") ||
    id.includes("node_modules/scheduler/")
  ) {
    return "vendor-react"
  }

  if (
    id.includes("node_modules/react-router") ||
    id.includes("node_modules/@remix-run")
  ) {
    return "vendor-router"
  }

  if (id.includes("node_modules/@supabase/")) {
    return "vendor-supabase"
  }

  if (
    id.includes("node_modules/lucide-react") ||
    id.includes("node_modules/@hugeicons/")
  ) {
    return "vendor-icons"
  }

  if (
    id.includes("node_modules/radix-ui") ||
    id.includes("node_modules/@radix-ui/")
  ) {
    return "vendor-radix"
  }

  if (
    id.includes("node_modules/framer-motion") ||
    id.includes("node_modules/motion-dom") ||
    id.includes("node_modules/motion-utils")
  ) {
    return "vendor-motion"
  }

  if (id.includes("node_modules/zustand")) {
    return "vendor-state"
  }

  if (
    id.includes("node_modules/class-variance-authority") ||
    id.includes("node_modules/clsx") ||
    id.includes("node_modules/tailwind-merge")
  ) {
    return "vendor-ui-utils"
  }

  // Only the admin Excel export loads these, on click.
  if (
    id.includes("node_modules/write-excel-file/") ||
    id.includes("node_modules/fflate/")
  ) {
    return "vendor-xlsx"
  }

  return "vendor-misc"
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(), // <-- Add the plugin here
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: vendorChunk,
      },
    },
  },
})
