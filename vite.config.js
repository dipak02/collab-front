import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const deploymentId = process.env.CF_PAGES_COMMIT_SHA
  || process.env.GITHUB_SHA
  || Date.now().toString(36)
const appVersion = `0.0.0+${deploymentId.slice(0, 12)}`

// https://vite.dev/config/
export default defineConfig({
  optimizeDeps: {
    include: ['jszip'],
  },
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [react(), tailwindcss()],
})
