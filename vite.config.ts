import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The GitHub repo is named "att", so the published site lives at
// https://junmaniger.github.io/att/ and every asset path needs that prefix.
export default defineConfig({
  base: '/att/',
  plugins: [react(), tailwindcss()],
})
