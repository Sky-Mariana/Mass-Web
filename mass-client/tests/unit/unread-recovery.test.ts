import { beforeEach, describe, expect, it } from 'vitest'
import { UnreadRecovery } from '../../src/shared/unread-recovery'

const at = '2026-12-11T07:00:00.000Z'
const cursor = (notificationId: string, createdAt = at) => ({ notificationId, createdAt })
let recovery: UnreadRecovery
beforeEach(() => {
  recovery = new UnreadRecovery()
  recovery.reset('u1')
})
describe('提示去重不修改后端已读状态', () => {
  it('首次登录有未读就提示', () => {
    expect(recovery.accept('u1', 3, cursor('100'))).toBe(true)
  })
  it('首次登录无未读不提示', () => {
    expect(recovery.accept('u1', 0)).toBe(false)
  })
  it('轮询或重连返回同一消息不重复提示', () => {
    recovery.accept('u1', 3, cursor('100'))
    expect(recovery.accept('u1', 3, cursor('100'))).toBe(false)
  })
  it('收到新消息即使未读总数相同仍可提示', () => {
    recovery.accept('u1', 3, cursor('100'))
    expect(recovery.accept('u1', 3, cursor('101'))).toBe(true)
  })
  it('已读最新消息后，较旧的未读消息不再弹出', () => {
    recovery.accept('u1', 3, cursor('100'))
    expect(recovery.accept('u1', 2, cursor('99'))).toBe(false)
  })
  it('通知ID为BIGINT时不丢失精度', () => {
    recovery.accept('u1', 1, cursor('9007199254740992'))
    expect(recovery.accept('u1', 2, cursor('9007199254740993'))).toBe(true)
  })
  it('比较时间优先于ID以匹配消息列表排序', () => {
    recovery.accept('u1', 1, cursor('100'))
    expect(recovery.accept('u1', 2, cursor('99', '2026-12-11T07:00:01.000Z'))).toBe(true)
  })
  it('已读全部后不再提示，后续新消息仍提示', () => {
    recovery.accept('u1', 1, cursor('100'))
    expect(recovery.accept('u1', 0)).toBe(false)
    expect(recovery.accept('u1', 1, cursor('101'))).toBe(true)
  })
  it('退出后重新登录仍提醒尚未读的消息', () => {
    recovery.accept('u1', 1, cursor('100'))
    recovery.reset(null)
    recovery.reset('u1')
    expect(recovery.accept('u1', 1, cursor('100'))).toBe(true)
  })
  it('切换账号后拒绝上一个会话迟到的查询结果', () => {
    recovery.reset('u2')
    expect(recovery.accept('u1', 5, cursor('100'))).toBe(false)
    expect(recovery.accept('u2', 1, cursor('100'))).toBe(true)
  })
})
