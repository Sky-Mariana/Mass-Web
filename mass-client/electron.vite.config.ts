import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { loadEnv } from 'vite'
import { backendProxy } from './config/backend-proxy'

export default defineConfig(({ mode }) => ({
  main: { plugins: [externalizeDepsPlugin()] },
  preload: { build: { rollupOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs' } } } },
  renderer: {
    server: { proxy: backendProxy(loadEnv(mode, process.cwd(), 'MASS_').MASS_API_BASE_URL) },
    plugins: [vue()],
    resolve: { alias: { '@': resolve('src/renderer/src') } },
    build: {
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (id.includes('element-plus')) return 'element-plus'
            if (
              id.includes('/@vue/') ||
              id.includes('/vue/') ||
              id.includes('/vue-router/') ||
              id.includes('/pinia/')
            )
              return 'vue'
            return 'vendor'
          }
        }
      }
    }
  }
}))
