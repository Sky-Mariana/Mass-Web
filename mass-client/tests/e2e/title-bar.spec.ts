import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const fixtureUrl = '/@fs' + fileURLToPath(new URL('../fixtures/title-bar.ts', import.meta.url))
for (const platform of ['darwin', 'win32']) {
  for (const variant of ['login', 'workspace'] as const) {
    test(`${platform} ${variant} 标题栏可拖区域与窗口按钮分离`, async ({ page }) => {
      await page.goto('/#/login')
      await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible()
      await page.evaluate(
        async ({ url, platform, variant }) => {
          const fixture = await import(url)
          fixture.mountTitleBar(platform, variant)
        },
        { url: fixtureUrl, platform, variant }
      )
      const header = page.locator('#title-bar-fixture .window-title-bar')
      await expect(header).toHaveCSS('-webkit-app-region', 'drag')
      await expect(header.locator('.drag-region')).toHaveCSS('-webkit-app-region', 'drag')
      await expect(header).toHaveCSS('user-select', 'none')
      if (platform === 'win32') {
        for (const label of ['最小化', '最大化或还原', '关闭窗口']) {
          const button = header.getByRole('button', { name: label, exact: true })
          await expect(button).toHaveCSS('-webkit-app-region', 'no-drag')
          await button.click()
        }
        const actions = await page.evaluate(
          async (url) => (await import(url)).windowActions(),
          fixtureUrl
        )
        expect(actions).toEqual(['minimize', 'maximize', 'close'])
      } else {
        await expect(header.locator('.window-controls')).toHaveCount(0)
        const leftPadding = await header.evaluate((node) =>
          parseFloat(getComputedStyle(node).paddingLeft)
        )
        expect(leftPadding).toBeGreaterThanOrEqual(82)
      }
    })
  }
}
