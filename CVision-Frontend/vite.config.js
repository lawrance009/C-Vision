import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // Vercel sets VERCEL. Without this check a missing address builds fine, then every visitor's
  // browser tries to reach a backend on their own computer.
  if (process.env.VERCEL && !env.VITE_API_URL) {
    throw new Error('Set VITE_API_URL to the backend address, e.g. https://api.example.com (see docs/DEPLOY.md)')
  }
  return { plugins: [react()] }
})
