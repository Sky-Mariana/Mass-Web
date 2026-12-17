import { expect, it } from 'vitest'
import { reactive } from 'vue'
import { requestPayload } from '../../src/shared/transport'

it('Vue 表单及嵌套批量项在 IPC 边界变为可结构化克隆的 DTO', () => {
  const form = reactive({ title: '需求', items: [{ id: '9007199254740993', rowVersion: '10' }] })
  expect(() => structuredClone(form)).toThrow()
  expect(structuredClone(requestPayload(form))).toEqual({
    title: '需求',
    items: [{ id: '9007199254740993', rowVersion: '10' }]
  })
})
