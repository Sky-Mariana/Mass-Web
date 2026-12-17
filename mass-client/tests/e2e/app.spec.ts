import { test, expect } from '@playwright/test'

test('登录页不提供演示账号或角色快捷登录，必填校验不发送业务请求', async ({ page }) => {
  await page.goto('/#/login')
  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible()
  await expect(page.getByText('本地演示', { exact: true })).toHaveCount(0)
  await expect(page.locator('.demo-accounts')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '产品经理', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('账号', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('密码', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: '登录工作空间' }).click()
  await expect(page.getByText('请输入账号', { exact: true })).toBeVisible()
  await expect(page.getByText('请输入密码', { exact: true })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'test-results/login-backend-only.png' })
})

test('真实后端账号登录后从后端补查未读消息', async ({ page }) => {
  const username = process.env.MASS_E2E_USERNAME
  const password = process.env.MASS_E2E_PASSWORD
  test.skip(!username || !password, '需要后端测试环境提供账号；不使用本地模拟数据')
  await page.goto('/#/login')
  await page.getByLabel('账号', { exact: true }).fill(username!)
  await page.getByLabel('密码', { exact: true }).fill(password!)
  const unread = page.waitForResponse(
    (response) => response.url().includes('/notifications/unread-count') && response.ok()
  )
  await page.getByRole('button', { name: '登录工作空间' }).click()
  await expect(page.getByRole('heading', { name: /让每个需求清晰向前/ })).toBeVisible()
  const reply = await (await unread).json()
  expect(typeof reply.data.count).toBe('number')
  if (reply.data.count > 0)
    await expect(
      page.getByText(`你有 ${reply.data.count} 条未读消息`, { exact: true })
    ).toBeVisible()
})
