import {
  roleLabels,
  type Operation,
  type ProductLine,
  type Role,
  type Summary,
  type User
} from './types'

type RecordData = Record<string, unknown>
function record(value: unknown, label: string): RecordData {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error(`${label}响应格式不正确，请核对后端接口`)
  return value as RecordData
}
function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}
function identifier(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value)
  return text(value)
}
const isRole = (value: unknown): value is Role =>
  typeof value === 'string' && Object.hasOwn(roleLabels, value)

export function normalizeUser(value: unknown): User {
  const data = record(value, '用户信息')
  const id = identifier(data.userId ?? data.id)
  const name = text(data.displayName ?? data.name)
  const roles = Array.isArray(data.roles)
    ? data.roles.filter(isRole)
    : isRole(data.role)
      ? [data.role]
      : []
  const role = isRole(data.role) ? data.role : roles[0]
  if (!id || !name || !role)
    throw new Error('后端用户信息缺少有效的用户ID、姓名或角色，请核对 /auth/me 响应')
  return { id, name, role, roles, username: text(data.username) }
}

function count(value: unknown, key: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new Error(`后端统计字段 ${key} 格式不正确`)
  return value
}
export function normalizeSummary(value: unknown): Summary {
  const data = record(value, '工作台统计')
  const pending = count(data.pending ?? data.PENDING_APPROVAL, 'PENDING_APPROVAL')
  const rejected = count(data.rejected ?? data.REJECTED, 'REJECTED')
  const review =
    data.review !== undefined
      ? count(data.review, 'review')
      : count(data.PENDING_REVIEW, 'PENDING_REVIEW') +
        count(data.PENDING_RE_REVIEW, 'PENDING_RE_REVIEW')
  const reviewed = count(data.reviewed ?? data.REVIEWED, 'REVIEWED')
  return {
    total:
      data.total !== undefined
        ? count(data.total, 'total')
        : pending + rejected + review + reviewed,
    pending,
    rejected,
    review,
    reviewed,
    overdue: data.overdue !== undefined ? count(data.overdue, 'overdue') : undefined
  }
}
export function normalizeProductLines(value: unknown): ProductLine[] {
  if (!Array.isArray(value)) throw new Error('后端可用产线列表格式不正确')
  return value.map((item) => {
    const data = record(item, '产线')
    const id = identifier(data.id)
    const name = text(data.lineName ?? data.name)
    const leaderId = identifier(data.leaderUserId ?? data.leaderId)
    if (!id || !name || !leaderId) throw new Error('后端产线信息缺少ID、名称或负责人ID')
    return {
      id,
      name,
      leaderId,
      leaderName: text(data.leaderName),
      memberIds: Array.isArray(data.memberIds)
        ? data.memberIds.filter((id): id is string => typeof id === 'string')
        : undefined
    }
  })
}

export function responseData(operation: Operation, value: unknown): unknown {
  if (operation === 'me') return normalizeUser(value)
  if (operation === 'login') {
    const data = record(value, '登录')
    return { ...data, user: normalizeUser(data.user) }
  }
  if (operation === 'summary') return normalizeSummary(value)
  if (operation === 'productLines') return normalizeProductLines(value)
  return value
}
