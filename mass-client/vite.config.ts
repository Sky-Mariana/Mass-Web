import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { backendProxy } from './config/backend-proxy'

export default defineConfig(({ mode }) => ({
  root: resolve('src/renderer'),
  plugins: [vue()],
  build: { outDir: resolve('dist/web'), emptyOutDir: true },
  server: {
    port: 5173,
    strictPort: true,
    proxy: backendProxy(loadEnv(mode, process.cwd(), 'MASS_').MASS_API_BASE_URL)
  },
  preview: {
    port: 4173,
    strictPort: true,
    proxy: backendProxy(loadEnv(mode, process.cwd(), 'MASS_').MASS_API_BASE_URL)
  }
}))
