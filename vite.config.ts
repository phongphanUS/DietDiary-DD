import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { aiDebugPlugin } from './scripts/dev/ai-debug-server.ts'

export default defineConfig({
  plugins: [react(), aiDebugPlugin()],
  optimizeDeps: { entries: ['index.html'] },
  server: { watch: { ignored: ['**/artifacts/**', '**/android/**'] } },
})
