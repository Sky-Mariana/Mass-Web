import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  shell,
  Tray
} from 'electron'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  getConnectionStatus,
  callService,
  restoreCredential,
  setNotificationSink,
  settings,
  stopSocket
} from './service'
import { operations, type Operation, type Preferences } from '../shared/types'

const here = dirname(fileURLToPath(import.meta.url))
let win: BrowserWindow
let tray: Tray
let quitting = false
let notificationSession = 0
const displayedNotifications = new Set<Notification>()
function show() {
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}
function trusted(event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) {
  return event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame
}
function trustedLink(value: string) {
  try {
    const url = new URL(value)
    const hosts = (process.env.MASS_TRUSTED_LINK_HOSTS || 'www.feishu.cn,feishu.cn')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      hosts.includes(url.hostname)
    )
  } catch {
    return false
  }
}
function trayIcon() {
  const size = 20
  const pixels = Buffer.alloc(size * size * 4)
  for (let y = 3; y < 17; y++)
    for (let x = 3; x < 17; x++)
      if (x < 6 || x > 13 || Math.abs(y - 4 - (x < 10 ? x - 5 : 14 - x)) < 2) {
        const i = (y * size + x) * 4
        pixels[i] = 248
        pixels[i + 1] = 140
        pixels[i + 2] = 129
        pixels[i + 3] = 255
      }
  const icon = nativeImage.createFromBitmap(pixels, { width: size, height: size, scaleFactor: 1 })
  if (process.platform === 'darwin') icon.setTemplateImage(true)
  return icon
}
function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 680,
    movable: true,
    show: false,
    frame: process.platform === 'darwin',
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hidden' as const, trafficLightPosition: { x: 16, y: 13 } }
      : {}),
    backgroundColor: '#0D0F14',
    title: 'Mass · 项目质量平台',
    webPreferences: {
      preload: join(here, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      additionalArguments: ['--mass-live']
    }
  })
  win.once('ready-to-show', () => win.show())
  win.on('close', (event) => {
    if (!quitting && settings.get('preferences').closeToTray) {
      event.preventDefault()
      win.hide()
    }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.on('will-attach-webview', (event) => event.preventDefault())
  win.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      title: '放弃未保存的内容？',
      message: '存在尚未提交的表单，退出后将丢失填写内容。',
      buttons: ['继续编辑', '放弃并退出'],
      defaultId: 0,
      cancelId: 0
    })
    if (choice === 1) event.preventDefault()
    else quitting = false
  })
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL)
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(here, '../renderer/index.html'))
  tray = new Tray(trayIcon())
  tray.setToolTip('Mass · 项目质量平台')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: '打开 Mass', click: show },
      { type: 'separator' },
      {
        label: '退出 Mass',
        click: () => {
          quitting = true
          app.quit()
        }
      }
    ])
  )
  tray.on('click', show)
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win) show()
  })
  app.whenReady().then(() => {
    restoreCredential()
    createWindow()
    Menu.setApplicationMenu(
      process.platform === 'darwin'
        ? Menu.buildFromTemplate([
            { role: 'appMenu' },
            { role: 'editMenu' },
            { role: 'viewMenu' },
            { role: 'windowMenu' }
          ])
        : null
    )
    ipcMain.handle(
      'mass:call',
      async (event, op: Operation, payload: Record<string, unknown> = {}) => {
        if (
          !trusted(event) ||
          !operations.includes(op) ||
          !payload ||
          typeof payload !== 'object' ||
          Array.isArray(payload) ||
          JSON.stringify(payload).length > 100000
        )
          return { code: 400, message: '无效的客户端操作', data: null }
        if (
          payload.id !== undefined &&
          (typeof payload.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(payload.id))
        )
          return { code: 400, message: '无效的资源编号', data: null }
        return callService(op, payload)
      }
    )
    ipcMain.on('mass:window', (event, action: string) => {
      if (!trusted(event)) return
      if (action === 'minimize') win.minimize()
      if (action === 'maximize') win.isMaximized() ? win.unmaximize() : win.maximize()
      if (action === 'close') win.close()
      if (action === 'quit') {
        quitting = true
        app.quit()
      }
    })
    ipcMain.on('mass:sync:subscribe', (event) => {
      if (trusted(event)) win.webContents.send('mass:sync', getConnectionStatus())
    })
    ipcMain.handle('mass:external', async (event, url: string) => {
      if (!trusted(event) || typeof url !== 'string' || !trustedLink(url)) return false
      await shell.openExternal(url)
      return true
    })
    ipcMain.handle('mass:preferences:get', (event) =>
      trusted(event) ? settings.get('preferences') : null
    )
    ipcMain.handle('mass:preferences:set', (event, p: Preferences) => {
      if (
        !trusted(event) ||
        !p ||
        !['dark', 'light', 'system'].includes(p.theme) ||
        ['desktopNotifications', 'notificationSound', 'closeToTray', 'launchAtLogin'].some(
          (k) => typeof p[k as keyof Preferences] !== 'boolean'
        )
      )
        throw new Error('无效的偏好设置')
      settings.set('preferences', {
        theme: p.theme,
        desktopNotifications: p.desktopNotifications,
        notificationSound: p.notificationSound,
        closeToTray: p.closeToTray,
        launchAtLogin: p.launchAtLogin
      })
      if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: p.launchAtLogin })
    })
    setNotificationSink((message, status) => {
      if (!win || win.isDestroyed()) return
      if (status === 'disconnected') {
        notificationSession++
        for (const notification of displayedNotifications) notification.close()
        displayedNotifications.clear()
      }
      if (status) win.webContents.send('mass:sync', status)
      const prefs = settings.get('preferences')
      if (message && prefs.desktopNotifications && Notification.isSupported()) {
        const notification = new Notification({
          title: message.title,
          body: message.body,
          silent: !prefs.notificationSound
        })
        const session = notificationSession
        displayedNotifications.add(notification)
        notification.on('close', () => displayedNotifications.delete(notification))
        notification.on('click', () => {
          if (session !== notificationSession) return
          show()
          win.webContents.send('mass:navigate', message.requirementId)
        })
        notification.show()
      }
    })
    app.on('activate', () => {
      if (win && !win.isDestroyed()) show()
      else createWindow()
    })
  })
  app.on('before-quit', () => {
    quitting = true
    stopSocket()
    tray?.destroy()
  })
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' || !settings.get('preferences').closeToTray) app.quit()
  })
}
