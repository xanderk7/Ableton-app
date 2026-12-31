import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves this project at https://<user>.github.io/Ableton-app/
// (GitHub Pages paths are case-sensitive and match the repo name exactly),
// so all built asset URLs must be prefixed with that path.
export default defineConfig({
  base: '/Ableton-app/',
  plugins: [react()],
})
