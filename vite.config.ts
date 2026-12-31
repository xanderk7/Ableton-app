import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves this project at https://<user>.github.io/ableton-app/,
// so all built asset URLs must be prefixed with that path.
export default defineConfig({
  base: '/ableton-app/',
  plugins: [react()],
})
