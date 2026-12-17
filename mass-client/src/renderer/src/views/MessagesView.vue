<script setup lang="ts">
import { onActivated, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  Bell,
  CheckCheck,
  ArrowUpRight,
  Clock3,
  Zap,
  Check,
  RotateCcw,
  RefreshCw
} from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { api, dateTime, relativeTime } from '../services/client'
import type { Message, Page } from '../../../shared/types'
import EmptyState from '../components/EmptyState.vue'
const app = useApp()
const router = useRouter()
const unreadOnly = ref(false)
const items = ref<Message[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const marking = ref(false)
const error = ref('')
let sequence = 0
async function load() {
  const request = ++sequence
  loading.value = true
  error.value = ''
  try {
    const result = await api<Page<Message>>('notifications', {
      page: page.value,
      pageSize: 10,
      unread: unreadOnly.value
    })
    if (request !== sequence) return
    items.value = result.items
    total.value = result.total
  } catch (e) {
    if (request === sequence) error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    if (request === sequence) loading.value = false
  }
}
onActivated(load)
watch([page, unreadOnly], load)
watch(() => app.revision, load)
async function open(message: Message) {
  try {
    if (!message.read) {
      await api('readNotification', { id: message.notificationId })
      message.read = true
      await app.refresh()
    }
    await router.push(`/requirements/${message.requirementId}`)
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '操作失败')
  }
}
async function markAll() {
  marking.value = true
  try {
    await api('readAll')
    await app.changed()
    await load()
    ElMessage.success('所有消息已标为已读')
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '操作失败')
  } finally {
    marking.value = false
  }
}
function filter(value: boolean) {
  page.value = 1
  unreadOnly.value = value
}
</script>
<template>
  <div class="page messages-page">
    <div class="page-heading">
      <div>
        <div class="page-overline">NOTIFICATION CENTER</div>
        <h1>
          消息中心<span v-if="app.unread" class="heading-count">{{ app.unread }} 未读</span>
        </h1>
        <p>审批与评审的关键消息，集中在这里查看。</p>
      </div>
      <el-button :disabled="!app.unread" :loading="marking" @click="markAll"
        ><CheckCheck :size="15" />全部标为已读</el-button
      >
    </div>
    <div class="messages-filter">
      <div class="segmented-control">
        <button :class="{ active: !unreadOnly }" @click="filter(false)">全部消息</button
        ><button :class="{ active: unreadOnly }" @click="filter(true)">
          未读<span v-if="app.unread">{{ app.unread }}</span>
        </button>
      </div>
      <span class="toolbar-spacer"></span><span class="muted">最近消息优先</span
      ><button class="icon-button" aria-label="刷新消息" @click="load">
        <RefreshCw :size="15" />
      </button>
    </div>
    <EmptyState
      v-if="error"
      type="error"
      title="消息加载失败"
      :description="error"
      retry
      @retry="load"
    />
    <div v-else class="panel messages-list" v-loading="loading">
      <EmptyState
        v-if="!items.length && !loading"
        :title="unreadOnly ? '没有未读消息' : '暂无消息'"
        description="需求有新的进展时，会在这里通知你。"
      /><button
        v-for="m in items"
        :key="m.notificationId"
        class="message-row"
        :class="{ unread: !m.read }"
        @click="open(m)"
      >
        <div class="message-type-icon" :class="m.eventType.toLowerCase()">
          <Zap v-if="m.eventType === 'URGED'" :size="19" /><RotateCcw
            v-else-if="m.eventType === 'REJECTED'"
            :size="19"
          /><Check v-else-if="m.eventType === 'APPROVED'" :size="19" /><Clock3
            v-else-if="m.eventType === 'APPROVAL_OVERDUE'"
            :size="19"
          /><Bell v-else :size="19" />
        </div>
        <div class="message-content">
          <strong>{{ m.title }}<i v-if="!m.read"></i></strong>
          <p>{{ m.body }}</p>
          <span class="mono"
            >MS-{{ m.requirementId }}<span>·</span>{{ dateTime(m.createdAt, true) }}</span
          >
        </div>
        <span class="message-time">{{ relativeTime(m.createdAt) }}</span><ArrowUpRight
          :size="16"
          class="message-arrow"
        />
      </button>
      <div v-if="total" class="table-footer">
        <span>共 {{ total }} 条消息</span
        ><el-pagination
          v-model:current-page="page"
          :page-size="10"
          :total="total"
          layout="prev, pager, next"
          small
        />
      </div>
    </div>
    <div class="page-bottom-note"><Bell :size="12" />通知偏好可在系统设置中调整</div>
  </div>
</template>
