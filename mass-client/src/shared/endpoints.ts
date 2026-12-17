import type { Operation } from './types'

export function endpoint(
  op: Operation,
  p: Record<string, unknown>
): { method: 'get' | 'post' | 'patch'; path: string; data?: unknown; params?: unknown } {
  const id = encodeURIComponent(String(p.id ?? ''))
  const { id: _id, ...body } = p
  const get = (path: string, params?: unknown) => ({ method: 'get' as const, path, params })
  const post = (path: string, data: unknown = body) => ({ method: 'post' as const, path, data })
  switch (op) {
    case 'login':
      return post('/auth/login')
    case 'logout':
      return post('/auth/logout', {})
    case 'me':
      return get('/auth/me')
    case 'productLines':
      return get('/product-lines/available')
    case 'summary':
      return get('/dashboard/summary')
    case 'todos':
      return get('/dashboard/todos', p)
    case 'requirements':
      return get('/requirements', p)
    case 'requirement':
      return get(`/requirements/${id}`)
    case 'create':
      return post('/requirements')
    case 'resubmit':
      return post(`/requirements/${id}/resubmit`)
    case 'approve':
      return post(`/requirements/${id}/approve`)
    case 'reject':
      return post(`/requirements/${id}/reject`)
    case 'urge':
      return post(`/requirements/${id}/urge`)
    case 'reviewResult':
      return post(`/requirements/${id}/review-result`)
    case 'submissions':
      return get(`/requirements/${id}/submissions`)
    case 'events':
      return get(`/requirements/${id}/events`)
    case 'reviewRounds':
      return get(`/requirements/${id}/review-rounds`)
    case 'batchApprove':
      return post('/approvals/batch-approve')
    case 'batchReject':
      return post('/approvals/batch-reject')
    case 'notifications':
      return get('/notifications', p)
    case 'unreadCount':
      return get('/notifications/unread-count')
    case 'readNotification':
      return { method: 'patch', path: `/notifications/${id}/read` }
    case 'readAll':
      return { method: 'patch', path: '/notifications/read-all' }
  }
}
