import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/')
          if (normalized.includes('commonjsHelpers')) {
            return 'vendor-react'
          }
          if (!normalized.includes('/node_modules/')) return

          if (
            normalized.includes('/pdfjs-dist/') ||
            normalized.includes('/pdf-lib/') ||
            normalized.includes('/react-pdf/')
          ) {
            return 'vendor-pdf'
          }

          if (
            normalized.includes('/openpgp/') ||
            normalized.includes('/bcryptjs/') ||
            normalized.includes('/crypto-js/')
          ) {
            return 'vendor-crypto'
          }

          if (normalized.includes('/recharts/') || normalized.includes('/d3-')) {
            return 'vendor-charts'
          }

          if (normalized.includes('/framer-motion/')) {
            return 'vendor-motion'
          }

          if (normalized.includes('/@supabase/')) {
            return 'vendor-supabase'
          }

          if (normalized.includes('/i18next') || normalized.includes('/react-i18next/')) {
            return 'vendor-i18n'
          }

          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/react-router') ||
            normalized.includes('/node_modules/@remix-run/router/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react'
          }
        },
      },
    },
  },
})
