import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ isPreview }) => ({
  plugins: [react()],
  // The build is a set of static pages, so preview must not fall back to the home page.
  appType: isPreview ? 'mpa' : 'spa',
}))
