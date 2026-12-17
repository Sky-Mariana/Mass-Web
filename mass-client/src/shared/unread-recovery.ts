import type { Message } from './types'

type Cursor = Pick<Message, 'notificationId' | 'createdAt'>
function newer(a: Cursor, b: Cursor) {
  const delta = Date.parse(a.createdAt) - Date.parse(b.createdAt)
  if (delta !== 0) return delta > 0
  if (/^\d+$/.test(a.notificationId) && /^\d+$/.test(b.notificationId))
    return BigInt(a.notificationId) > BigInt(b.notificationId)
  return a.notificationId > b.notificationId
}

// This only deduplicates prompts during the current login. The backend owns unread state.
export class UnreadRecovery {
  private userId: string | null = null
  private initialized = false
  private newest: Cursor | undefined
  reset(userId: string | null) {
    this.userId = userId
    this.initialized = false
    this.newest = undefined
  }
  accept(userId: string, count: number, latest?: Cursor): boolean {
    if (userId !== this.userId) return false
    const initial = !this.initialized
    this.initialized = true
    const arrived = !!latest && (!this.newest || newer(latest, this.newest))
    if (arrived) this.newest = latest
    return count > 0 && (initial || arrived)
  }
}
