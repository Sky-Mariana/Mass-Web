import axios from 'axios'
import Store from 'electron-store'
import { app, safeStorage } from 'electron'
import WebSocket from 'ws'
import { endpoint } from '../shared/endpoints'
import { apiBase, configurationError } from './config'
import {
  defaultPreferences,
  type Message,
  type Operation,
  type Preferences,
  type Reply
} from '../shared/types'

if (process.env.MASS_USER_DATA_DIR) app.setPath('userData', process.env.MASS_USER_DATA_DIR)
export const settings = new Store<{
  preferences: Preferences
  credential?: string
}>({ defaults: { preferences: defaultPreferences } })
export { apiBase } from './config'
// Remove obsolete local business fixtures from earlier development builds.
settings.delete('demo' as never)
let token: string | null = null
let socket: WebSocket | null = null
let retry: ReturnType<typeof setTimeout> | undefined
let heartbeat: ReturnType<typeof setInterval> | undefined
let attempts = 0
let alive = true
const seen = new Set<string>()
let sink: (message?: Message, status?: string) => void = () => {}
let connectionStatus = 'disconnected'
export function getConnectionStatus() {
  return connectionStatus
}
function syncStatus(status: string) {
  if (status !== 'refresh') connectionStatus = status
  sink(undefined, status)
}

export function stopSocket() {
  clearTimeout(retry)
  clearInterval(heartbeat)
  const previous = socket
  socket = null
  previous?.removeAllListeners()
  previous?.on('error', () => {})
  previous?.close()
  seen.clear()
  syncStatus('disconnected')
}
export function setNotificationSink(callback: typeof sink) {
  sink = callback
}
export function connectSocket() {
  if (!apiBase || !token || socket) return
  syncStatus('connecting')
  const url = new URL('/ws/notifications', apiBase)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  const ws = new WebSocket(url, {
    headers: { Authorization: `Bearer ${token}` },
    handshakeTimeout: 10000
  })
  socket = ws
  ws.on('open', () => {
    attempts = 0
    alive = true
    syncStatus('connected')
    syncStatus('refresh')
    heartbeat = setInterval(() => {
      if (!alive) {
        ws.terminate()
        return
      }
      alive = false
      ws.ping()
    }, 30000)
  })
  ws.on('pong', () => {
    alive = true
  })
  ws.on('message', (buffer) => {
    try {
      const event = JSON.parse(buffer.toString()) as Message
      if (
        typeof event.notificationId !== 'string' ||
        !/^\d+$/.test(event.requirementId) ||
        typeof event.title !== 'string' ||
        typeof event.body !== 'string' ||
        typeof event.eventType !== 'string' ||
        seen.has(event.notificationId)
      )
        return
      seen.add(event.notificationId)
      if (seen.size > 512) seen.delete(seen.values().next().value!)
      sink(event, 'refresh')
    } catch {
      /* Invalid messages do not affect the connection. */
    }
  })
  ws.on('error', () => {
    syncStatus('reconnecting')
  })
  ws.on('close', () => {
    clearInterval(heartbeat)
    if (socket !== ws) return
    socket = null
    syncStatus('reconnecting')
    if (token)
      retry = setTimeout(
        connectSocket,
        Math.min(30000, 1000 * 2 ** attempts++) + Math.random() * 500
      )
  })
}

export function restoreCredential() {
  const encrypted = settings.get('credential')
  if (encrypted && safeStorage.isEncryptionAvailable()) {
    try {
      token = safeStorage.decryptString(Buffer.from(encrypted, 'base64'))
    } catch {
      settings.delete('credential')
    }
  }
}
export async function callService(op: Operation, payload: Record<string, unknown>): Promise<Reply> {
  if (configurationError) return { code: 503, message: configurationError, data: null }
  if (op !== 'login' && !token) return { code: 401, message: '请先登录', data: null }
  const target = endpoint(op, payload)
  const requestToken = token
  try {
    const response = await axios.request<Reply>({
      url: apiBase + target.path,
      method: target.method,
      params: target.params,
      data: target.data,
      timeout: 15000,
      maxRedirects: 0,
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    const reply = response.data
    if (!reply || typeof reply.code !== 'number')
      return { code: 502, message: '服务响应格式异常', data: null }
    if (reply.code === 401 && requestToken === token) {
      token = null
      settings.delete('credential')
      stopSocket()
    }
    if (op === 'login' && reply.code === 0) {
      const session = reply.data as { token?: string; accessToken?: string }
      const next = session.token ?? session.accessToken
      if (!next) return { code: 502, message: '登录响应缺少会话信息', data: null }
      if (
        !safeStorage.isEncryptionAvailable() ||
        safeStorage.getSelectedStorageBackend?.() === 'basic_text'
      )
        return { code: 500, message: '系统安全存储不可用，无法保存登录凭证', data: null }
      stopSocket()
      token = next
      settings.set('credential', safeStorage.encryptString(token).toString('base64'))
      connectSocket()
      const me = await callService('me', {})
      return me.code === 0 ? { ...me, data: { user: me.data } } : me
    }
    if (op === 'me' && reply.code === 0) connectSocket()
    return reply
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const code = error.response?.status ?? 503
      if (code === 401 && requestToken === token) {
        token = null
        settings.delete('credential')
        stopSocket()
      }
      const body = error.response?.data as Partial<Reply> | undefined
      return {
        code,
        message:
          body?.message ||
          (code === 503 ? '网络连接失败，请检查网络后重试' : '请求失败，请稍后重试'),
        data: body?.data ?? null,
        traceId: body?.traceId
      }
    }
    return { code: 500, message: '客户端请求异常', data: null }
  } finally {
    if (op === 'logout') {
      token = null
      settings.delete('credential')
      stopSocket()
    }
  }
}
