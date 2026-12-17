export const statuses = {
  PENDING_APPROVAL: '待审批',
  REJECTED: '已驳回',
  PENDING_REVIEW: '待评审',
  PENDING_RE_REVIEW: '待再次评审',
  REVIEWED: '已评审'
} as const
export type Status = keyof typeof statuses
export type Role = 'PRODUCT_MANAGER' | 'PRODUCT_LEADER' | 'DEVELOPER' | 'TESTER'
export const roleLabels: Record<Role, string> = {
  PRODUCT_MANAGER: '产品经理',
  PRODUCT_LEADER: '产品负责人',
  DEVELOPER: '研发人员',
  TESTER: '测试人员'
}
export type Action = 'approve' | 'reject' | 'resubmit' | 'urge' | 'review'
export interface User {
  id: string
  name: string
  role: Role
  roles?: Role[]
  username?: string
}
export interface ProductLine {
  id: string
  name: string
  leaderId: string
  leaderName?: string
  memberIds?: string[]
}
export interface RequirementForm {
  productLineId: string
  title: string
  businessParty: string
  businessDemand: string
  documentUrl: string
  expectedLaunchStartDate: string
  expectedLaunchEndDate: string
  reviewScheduledAt: string
}
export interface HistoryEvent {
  id: string
  title: string
  actor: string
  at: string
  note?: string
}
export interface ReviewRound {
  roundNo: number
  result?: 'PASSED' | 'FAILED'
  resultNote?: string
  recordedAt?: string
  actor?: string
}
export interface Submission {
  submissionNo: number
  submittedAt: string
  decision: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejectionReason?: string
}
export interface Requirement extends RequirementForm {
  id: string
  requirementNo: string
  applicantId: string
  applicantName: string
  leaderId: string
  productLineName: string
  status: Status
  rowVersion: string
  submissionNo: number
  roundNo: number
  latestSubmittedAt: string
  overdue: boolean
  urgeCount: number
  nextAllowedAt?: string
  availableActions: Action[]
  rejectionReason?: string
  history: HistoryEvent[]
  reviewRounds: ReviewRound[]
  submissions: Submission[]
}
export interface Message {
  notificationId: string
  userId?: string
  requirementId: string
  title: string
  body: string
  createdAt: string
  read: boolean
  eventType: string
}
export interface Query {
  page?: number
  pageSize?: number
  search?: string
  status?: Status | ''
  scope?: 'all' | 'approval' | 'review'
  productLineId?: string
}
export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
export interface Summary {
  total: number
  pending: number
  rejected: number
  review: number
  reviewed: number
  overdue?: number
}
export interface Preferences {
  theme: 'dark' | 'light' | 'system'
  desktopNotifications: boolean
  notificationSound: boolean
  closeToTray: boolean
  launchAtLogin: boolean
}
export interface ErrorData {
  nextAllowedAt?: string
  serverTime?: string
}
export interface Reply<T = unknown> {
  code: number
  message: string
  data: T
  traceId?: string
  timestamp?: string
}
export const operations = [
  'login',
  'logout',
  'me',
  'productLines',
  'summary',
  'todos',
  'requirements',
  'requirement',
  'create',
  'resubmit',
  'approve',
  'reject',
  'batchApprove',
  'batchReject',
  'urge',
  'reviewResult',
  'submissions',
  'events',
  'reviewRounds',
  'notifications',
  'unreadCount',
  'readNotification',
  'readAll'
] as const
export type Operation = (typeof operations)[number]
export interface MassBridge {
  call: (operation: Operation, payload?: Record<string, unknown>) => Promise<Reply>
  window: (action: 'minimize' | 'maximize' | 'close' | 'quit') => void
  openExternal: (url: string) => Promise<boolean>
  getPreferences: () => Promise<Preferences>
  setPreferences: (preferences: Preferences) => Promise<void>
  onNotification: (callback: (id: string) => void) => () => void
  onSync: (callback: (status: string) => void) => () => void
  environment: {
    platform: string
    mode: 'live'
    sandboxed: boolean
    contextIsolated: boolean
  }
}
export const defaultPreferences: Preferences = {
  theme: 'dark',
  desktopNotifications: true,
  notificationSound: false,
  closeToTray: true,
  launchAtLogin: false
}
