import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves the site from /midway/
export default defineConfig({
  base: '/midway/',
  plugins: [react()],
})
