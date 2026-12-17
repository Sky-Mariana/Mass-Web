import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('生产 Electron 保持沙箱隔离，未配置后端不回退演示账号', async () => {
  const userData = await mkdtemp(join(tmpdir(), 'mass-desktop-test-'))
  const app = await electron.launch({
    args: ['.', `--user-data-dir=${userData}`],
    env: { ...process.env, MASS_API_BASE_URL: '', MASS_USER_DATA_DIR: userData }
  })
  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible()
    const titleBar = page.getByRole('banner', { name: '窗口标题栏' })
    await expect(titleBar).toHaveCSS('-webkit-app-region', 'drag')
    await expect(titleBar.locator('.drag-region')).toHaveCSS('-webkit-app-region', 'drag')
    await expect(page.getByLabel('账号', { exact: true })).not.toHaveCSS(
      '-webkit-app-region',
      'drag'
    )
    expect(
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMovable())
    ).toBe(true)
    const environment = await page.evaluate(() => window.mass?.environment)
    expect(environment?.mode).toBe('live')
    expect(environment?.sandboxed).toBe(true)
    expect(environment?.contextIsolated).toBe(true)
    await expect(page.locator('.demo-accounts')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '产品经理', exact: true })).toHaveCount(0)
    const result = await page.evaluate(() => window.mass!.call('me'))
    expect(result.code).toBe(503)
    expect(result.message).toContain('尚未配置后端')
    expect(result.data).toBeNull()
  } finally {
    await app.close()
    await rm(userData, { recursive: true, force: true })
  }
})
