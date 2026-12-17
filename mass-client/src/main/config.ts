import { app } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'

if (!app.isPackaged) {
  const file = resolve(process.cwd(), '.env.local')
  if (existsSync(file)) {
    const values = parseEnv(readFileSync(file, 'utf8'))
    for (const key of ['MASS_API_BASE_URL', 'MASS_TRUSTED_LINK_HOSTS']) {
      if (process.env[key] === undefined && values[key]) process.env[key] = values[key]
    }
  }
}
export const apiBase = process.env.MASS_API_BASE_URL?.replace(/\/$/, '') || ''
export const configurationError = (() => {
  if (!apiBase) return '尚未配置后端服务，请在 .env.local 中设置 MASS_API_BASE_URL 后重新启动'
  try {
    const url = new URL(apiBase)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    )
      return '后端地址无效：正式服务需使用 HTTPS，本机调试可使用 HTTP'
    return ''
  } catch {
    return '后端地址无效，请检查 MASS_API_BASE_URL'
  }
})()
