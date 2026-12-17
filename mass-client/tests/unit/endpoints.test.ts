import { expect, it } from 'vitest'
import { endpoint } from '../../src/shared/endpoints'
it('未读恢复参数原样送到后端查询接口', () => {
  const query = { unread: true, page: 1, pageSize: 1 }
  expect(endpoint('notifications', query)).toEqual({
    method: 'get',
    path: '/notifications',
    params: query
  })
})
it('显示提示只查询，不隐式标记已读', () => {
  expect(endpoint('unreadCount', {}).method).toBe('get')
  expect(endpoint('notifications', { unread: true }).method).toBe('get')
})
it('单条和全部已读调用不同的PATCH接口', () => {
  expect(endpoint('readNotification', { id: '9007199254740993' })).toEqual({
    method: 'patch',
    path: '/notifications/9007199254740993/read'
  })
  expect(endpoint('readAll', {})).toEqual({ method: 'patch', path: '/notifications/read-all' })
})
it('资源ID不能被解释为额外路径', () => {
  expect(endpoint('requirement', { id: 'a/b' }).path).toBe('/requirements/a%2Fb')
})
