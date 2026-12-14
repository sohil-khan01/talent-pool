import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: 'all',
    proxy: {
      '^/api': {
        target: process.env.VITE_API_BASE_URL || 'http://localhost:2000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  plugins: [react(), tailwindcss()],
  define: {
    global: 'globalThis',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // React core — always needed
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          // Heavy drag-and-drop library — only used in HiringPipeline
          'vendor-dnd': ['@hello-pangea/dnd'],
          // Icons
          'vendor-icons': ['lucide-react', 'react-icons'],
          // PDF generation — only used in resume customizer
          'vendor-pdf': ['html2pdf.js'],
        },
      },
    },
    // Warn if any chunk exceeds 600KB
    chunkSizeWarningLimit: 600,
  },
})