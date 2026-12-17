import { contextBridge, ipcRenderer } from 'electron'
import type { MassBridge } from '../shared/types'

const subscribe = (channel: string, callback: (value: string) => void) => {
  const handler = (_event: Electron.IpcRendererEvent, value: string) => callback(value)
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}
const bridge: MassBridge = {
  call: (operation, payload = {}) => ipcRenderer.invoke('mass:call', operation, payload),
  window: (action) => ipcRenderer.send('mass:window', action),
  openExternal: (url) => ipcRenderer.invoke('mass:external', url),
  getPreferences: () => ipcRenderer.invoke('mass:preferences:get'),
  setPreferences: (preferences) => ipcRenderer.invoke('mass:preferences:set', preferences),
  onNotification: (callback) => subscribe('mass:navigate', callback),
  onSync: (callback) => {
    const unsubscribe = subscribe('mass:sync', callback)
    ipcRenderer.send('mass:sync:subscribe')
    return unsubscribe
  },
  environment: {
    platform: process.platform,
    mode: 'live',
    sandboxed: process.sandboxed,
    contextIsolated: process.contextIsolated
  }
}
contextBridge.exposeInMainWorld('mass', bridge)
