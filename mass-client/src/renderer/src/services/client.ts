import { requestPayload } from '../../../shared/transport'
import { endpoint } from '../../../shared/endpoints'
import { responseData } from '../../../shared/adapters'
import {
  defaultPreferences,
  type MassBridge,
  type Operation,
  type Preferences,
  type Reply
} from '../../../shared/types'

function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Preferences are optional when storage is unavailable. */
  }
}
// Older development builds stored synthetic business records. Never read or reuse them.
try {
  localStorage.removeItem('mass:demo:v1')
  localStorage.removeItem('mass:demo:user')
} catch {}
let browserToken: string | null = null
const syncListeners = new Set<(status: string) => void>()
let browserStatus = 'connecting'
function browserConnection(status: string) {
  if (status === browserStatus) return
  browserStatus = status
  syncListeners.forEach((fn) => fn(status))
}
async function browserCall(
  operation: Operation,
  payload: Record<string, unknown> = {}
): Promise<Reply> {
  const requestToken = browserToken
  const target = endpoint(operation, payload)
  const query = new URLSearchParams()
  if (target.params)
    for (const [key, value] of Object.entries(target.params as Record<string, unknown>))
      if (value !== undefined && value !== '') query.set(key, String(value))
  try {
    const response = await fetch(`/api/v1${target.path}${query.size ? `?${query}` : ''}`, {
      method: target.method.toUpperCase(),
      credentials: 'same-origin',
      signal: AbortSignal.timeout(15000),
      headers: {
        ...(target.data ? { 'Content-Type': 'application/json' } : {}),
        ...(browserToken ? { Authorization: `Bearer ${browserToken}` } : {})
      },
      ...(target.data ? { body: JSON.stringify(target.data) } : {})
    })
    const reply = (await response.json()) as Reply
    if (!reply || typeof reply.code !== 'number') throw new Error('Invalid API response')
    if (!response.ok) reply.code = response.status
    if (reply.code === 401 && requestToken === browserToken) {
      browserToken = null
      browserConnection('disconnected')
    } else if (response.ok) browserConnection('connected')
    if (operation === 'login' && reply.code === 0) {
      const data = reply.data as { token?: string; accessToken?: string }
      browserToken = data.token || data.accessToken || null
      const me = await browserCall('me')
      return me.code === 0 ? { ...me, data: { user: me.data } } : me
    }
    return reply
  } catch {
    browserConnection('disconnected')
    return { code: 503, message: '后端连接失败，请检查后端服务地址及代理配置', data: null }
  } finally {
    if (operation === 'logout') {
      browserToken = null
      browserConnection('disconnected')
    }
  }
}
const browserBridge: MassBridge = {
  call: browserCall,
  window: () => {},
  async openExternal(url) {
    try {
      const target = new URL(url)
      if (!['https:', 'http:'].includes(target.protocol) || target.username || target.password)
        return false
      window.open(target.href, '_blank', 'noopener,noreferrer')
      return true
    } catch {
      return false
    }
  },
  async getPreferences() {
    return { ...defaultPreferences, ...readLocal<Partial<Preferences>>('mass:preferences', {}) }
  },
  async setPreferences(p) {
    writeLocal('mass:preferences', p)
  },
  onNotification: () => () => {},
  onSync(callback) {
    syncListeners.add(callback)
    queueMicrotask(() => {
      if (syncListeners.has(callback)) callback(browserStatus)
    })
    return () => {
      syncListeners.delete(callback)
    }
  },
  environment: { platform: 'browser', mode: 'live', sandboxed: false, contextIsolated: false }
}
export const bridge = window.mass ?? browserBridge
export class ApiError extends Error {
  constructor(
    public code: number,
    message: string,
    public data: Record<string, unknown> = {}
  ) {
    super(message)
  }
}
let unauthorized = () => {}
let sessionVersion = 0
export function onUnauthorized(callback: () => void) {
  unauthorized = callback
}
export async function api<T>(operation: Operation, payload: object = {}): Promise<T> {
  if (operation === 'login' || operation === 'logout') sessionVersion++
  const currentSession = sessionVersion
  let reply: Reply
  try {
    reply = await bridge.call(operation, requestPayload(payload))
  } catch {
    throw new ApiError(503, '连接失败，请检查网络后重试')
  }
  if (reply.code !== 0) {
    if (
      reply.code === 401 &&
      currentSession === sessionVersion &&
      operation !== 'login' &&
      operation !== 'me'
    )
      unauthorized()
    throw new ApiError(reply.code, reply.message, (reply.data || {}) as Record<string, unknown>)
  }
  try {
    return responseData(operation, reply.data) as T
  } catch (error) {
    throw new ApiError(502, error instanceof Error ? error.message : '后端响应格式不正确')
  }
}
export const operationKey = () => crypto.randomUUID()
export function dateTime(value?: string, full = false) {
  if (!value) return '—'
  const d = new Date(value)
  if (!Number.isFinite(d.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    ...(full ? { year: 'numeric' } : {}),
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
    .format(d)
    .replaceAll('/', '-')
}
export function relativeTime(value: string) {
  const delta = Math.max(0, Date.now() - Date.parse(value))
  if (delta < 60000) return '刚刚'
  if (delta < 3600000) return `${Math.floor(delta / 60000)} 分钟前`
  if (delta < 86400000) return `${Math.floor(delta / 3600000)} 小时前`
  return dateTime(value)
}
