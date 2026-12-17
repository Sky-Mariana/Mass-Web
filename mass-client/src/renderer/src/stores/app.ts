import { computed, reactive, ref } from 'vue'
import { defineStore } from 'pinia'
import { api, bridge } from '../services/client'
import {
  defaultPreferences,
  type Preferences,
  type Summary,
  type User,
  type Message,
  type Page
} from '../../../shared/types'

export interface Tab {
  path: string
  title: string
}
export const useApp = defineStore('app', () => {
  const user = ref<User | null>(null)
  const ready = ref(false)
  const prefs = reactive<Preferences>({ ...defaultPreferences })
  const summary = ref<Summary>({
    total: 0,
    pending: 0,
    rejected: 0,
    review: 0,
    reviewed: 0,
    overdue: 0
  })
  const unread = ref(0)
  const tabs = ref<Tab[]>([{ path: '/dashboard', title: '工作台' }])
  const dirty = reactive<Record<string, boolean>>({})
  const generations = reactive<Record<string, number>>({})
  const revision = ref(0)
  const connection = ref('connecting')
  const isProduct = computed(
    () => user.value?.role === 'PRODUCT_MANAGER' || user.value?.roles?.includes('PRODUCT_MANAGER')
  )
  const isLeader = computed(
    () => user.value?.role === 'PRODUCT_LEADER' || user.value?.roles?.includes('PRODUCT_LEADER')
  )
  function applyTheme() {
    const dark =
      prefs.theme === 'dark' ||
      (prefs.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme)
  async function init() {
    Object.assign(prefs, await bridge.getPreferences())
    applyTheme()
    try {
      user.value = await api<User>('me')
      await refresh()
    } catch {
      user.value = null
    } finally {
      ready.value = true
    }
  }
  async function refresh() {
    const userId = user.value?.id
    if (!userId) return
    const [s, count] = await Promise.all([
      api<Summary>('summary'),
      api<{ count: number }>('unreadCount')
    ])
    if (user.value?.id !== userId) return
    summary.value = s
    unread.value = count.count
  }
  async function changed() {
    revision.value++
    try {
      await refresh()
    } catch {
      /* A failed summary refresh must not replay an accepted write. */
    }
  }
  async function recoverInbox() {
    const userId = user.value?.id
    if (!userId) return
    const [count, page] = await Promise.all([
      api<{ count: number }>('unreadCount'),
      api<Page<Message>>('notifications', { unread: true, page: 1, pageSize: 1 })
    ])
    if (user.value?.id !== userId) return
    unread.value = count.count
    return { userId, count: count.count, latest: page.items[0] }
  }
  function reset() {
    user.value = null
    summary.value = { total: 0, pending: 0, rejected: 0, review: 0, reviewed: 0, overdue: 0 }
    connection.value = 'connecting'
    tabs.value = [{ path: '/dashboard', title: '工作台' }]
    unread.value = 0
    Object.keys(dirty).forEach((k) => delete dirty[k])
    Object.keys(generations).forEach((k) => delete generations[k])
  }
  async function logout() {
    try {
      await api('logout')
    } finally {
      reset()
    }
  }
  function openTab(tab: Tab) {
    const existing = tabs.value.find((t) => t.path === tab.path)
    if (existing) existing.title = tab.title
    else tabs.value.push(tab)
  }
  function removeTab(path: string) {
    const index = tabs.value.findIndex((t) => t.path === path)
    tabs.value = tabs.value.filter((t) => t.path !== path)
    delete dirty[path]
    generations[path] = (generations[path] || 0) + 1
    return tabs.value[Math.max(0, index - 1)]?.path || '/dashboard'
  }
  async function savePreferences(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch }
    await bridge.setPreferences(next)
    Object.assign(prefs, next)
    applyTheme()
  }
  return {
    user,
    ready,
    prefs,
    summary,
    unread,
    tabs,
    dirty,
    generations,
    revision,
    connection,
    isProduct,
    isLeader,
    init,
    refresh,
    recoverInbox,
    changed,
    reset,
    logout,
    openTab,
    removeTab,
    savePreferences
  }
})
