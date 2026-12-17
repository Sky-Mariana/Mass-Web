<script setup lang="ts">
import { h, onMounted, onUnmounted, watch } from 'vue'
import { ElConfigProvider, ElNotification } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { useRouter } from 'vue-router'
import { bridge } from './services/client'
import { useApp } from './stores/app'
import { UnreadRecovery } from '../../shared/unread-recovery'
const app = useApp()
const router = useRouter()
let cleanNotification = () => {}
let cleanSync = () => {}
const recovery = new UnreadRecovery()
let generation = 0
let inFlight = false
let again = false
let poll: ReturnType<typeof setInterval> | undefined
let prompt: ReturnType<typeof ElNotification> | undefined
let promptedCount = 0
watch(
  () => app.unread,
  (count) => {
    if (!count || count < promptedCount) {
      prompt?.close()
      prompt = undefined
      promptedCount = 0
    }
  }
)
async function recover() {
  if (!app.user) return
  if (inFlight) {
    again = true
    return
  }
  const current = generation
  inFlight = true
  try {
    const snapshot = await app.recoverInbox()
    if (current !== generation || !snapshot) return
    if (recovery.accept(snapshot.userId, snapshot.count, snapshot.latest)) {
      void app.changed()
      prompt?.close()
      promptedCount = snapshot.count
      prompt = ElNotification({
        title: `你有 ${snapshot.count} 条未读消息`,
        message: h('div', [
          h('p', '包含离线期间收到的通知，请到消息中心查看。'),
          h(
            'button',
            {
              class: 'notification-open',
              onClick: () => {
                prompt?.close()
                void router.push('/messages')
              }
            },
            '查看消息'
          )
        ]),
        duration: 0,
        type: 'info'
      })
    }
  } catch {
    /* Durable unread messages remain on the backend and are retried on the next sync. */
  } finally {
    if (current === generation) {
      inFlight = false
      if (again) {
        again = false
        void recover()
      }
    }
  }
}
watch(
  () => app.user?.id,
  (userId) => {
    generation++
    inFlight = false
    again = false
    clearInterval(poll)
    prompt?.close()
    recovery.reset(userId || null)
    if (userId) {
      void recover()
      poll = setInterval(() => {
        void recover()
      }, 30000)
    }
  },
  { immediate: true }
)
const resume = () => {
  if (document.visibilityState === 'visible') void recover()
}
const beforeUnload = (event: BeforeUnloadEvent) => {
  if (Object.values(app.dirty).some(Boolean)) {
    event.preventDefault()
    event.returnValue = ''
  }
}
onMounted(() => {
  cleanNotification = bridge.onNotification((id) => {
    if (app.user) void router.push(`/requirements/${id}`)
    else void router.push({ path: '/login', query: { redirect: `/requirements/${id}` } })
  })
  cleanSync = bridge.onSync((status) => {
    if (status === 'refresh') {
      void app.changed()
      void recover()
    } else {
      app.connection = status
      if (status === 'connected') void recover()
    }
  })
  window.addEventListener('beforeunload', beforeUnload)
  window.addEventListener('online', resume)
  document.addEventListener('visibilitychange', resume)
})
onUnmounted(() => {
  cleanNotification()
  cleanSync()
  window.removeEventListener('beforeunload', beforeUnload)
  window.removeEventListener('online', resume)
  document.removeEventListener('visibilitychange', resume)
  clearInterval(poll)
  prompt?.close()
})
</script>
<template>
  <ElConfigProvider :locale="zhCn"><router-view /></ElConfigProvider>
</template>
