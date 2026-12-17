import { describe, expect, it } from 'vitest'
import {
  normalizeProductLines,
  normalizeSummary,
  normalizeUser,
  responseData
} from '../../src/shared/adapters'

describe('真实后端DTO适配', () => {
  it('将用户的userId/displayName/roles映射为页面字段', () => {
    expect(
      normalizeUser({
        userId: '9007199254740993',
        displayName: '测试用户',
        roles: ['PRODUCT_MANAGER']
      })
    ).toEqual({
      id: '9007199254740993',
      name: '测试用户',
      role: 'PRODUCT_MANAGER',
      roles: ['PRODUCT_MANAGER'],
      username: undefined
    })
  })
  it('登录和会话恢复使用同一份用户适配', () => {
    const user = { userId: '1', displayName: '测试用户', roles: ['PRODUCT_MANAGER'] }
    expect(responseData('login', { user })).toEqual({ user: responseData('me', user) })
  })
  it('兼容已规范化的用户信息', () => {
    expect(
      normalizeUser({ id: '1', name: '测试用户', role: 'PRODUCT_LEADER', username: 'account' }).role
    ).toBe('PRODUCT_LEADER')
  })
  it('缺失姓名或有效角色时拒绝进入页面，给出明确接口错误', () => {
    expect(() => normalizeUser({ userId: '1', roles: ['PRODUCT_MANAGER'] })).toThrow('姓名')
    expect(() =>
      normalizeUser({ userId: '1', displayName: '测试用户', roles: ['UNKNOWN'] })
    ).toThrow('角色')
  })
  it('保留后端返回的多角色，不自行授予其他角色', () => {
    expect(
      normalizeUser({
        userId: '1',
        displayName: '测试用户',
        roles: ['PRODUCT_MANAGER', 'PRODUCT_LEADER']
      }).roles
    ).toEqual(['PRODUCT_MANAGER', 'PRODUCT_LEADER'])
  })
  it('合并首次和再次评审统计，按五个主状态计算总数', () => {
    expect(
      normalizeSummary({
        PENDING_APPROVAL: 2,
        REJECTED: 1,
        PENDING_REVIEW: 3,
        PENDING_RE_REVIEW: 1,
        REVIEWED: 4,
        pendingApprovals: 2,
        pendingReviews: 4
      })
    ).toEqual({ total: 11, pending: 2, rejected: 1, review: 4, reviewed: 4, overdue: undefined })
  })
  it('统计字段错误时不以虚构的零填充', () => {
    expect(() => normalizeSummary({})).toThrow('PENDING_APPROVAL')
  })
  it('产线映射使用lineName和leaderUserId，不虚构负责人姓名', () => {
    expect(normalizeProductLines([{ id: '1', lineName: '产线', leaderUserId: '2' }])).toEqual([
      { id: '1', name: '产线', leaderId: '2', leaderName: undefined, memberIds: undefined }
    ])
  })
})
