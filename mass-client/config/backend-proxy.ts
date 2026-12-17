import type { ProxyOptions } from 'vite'

export function backendProxy(apiBase?: string): Record<string, ProxyOptions> | undefined {
  if (!apiBase) return undefined
  const url = new URL(apiBase)
  const path = url.pathname.replace(/\/$/, '')
  return {
    '/api/v1': {
      target: url.origin,
      changeOrigin: true,
      rewrite: (value) => path + value.slice('/api/v1'.length)
    }
  }
}
