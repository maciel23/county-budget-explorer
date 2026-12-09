import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const filingsProxy = {
  "/filings": {
    target: "https://apps.dca.ga.gov",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/filings/, "/development/Research/programs/documents/RLGF"),
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: filingsProxy },
  preview: { proxy: filingsProxy },
})
