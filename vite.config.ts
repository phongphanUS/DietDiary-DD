import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { aiDebugPlugin } from './ai-debug-server.ts'

export default defineConfig({ plugins: [react(), aiDebugPlugin()] })
