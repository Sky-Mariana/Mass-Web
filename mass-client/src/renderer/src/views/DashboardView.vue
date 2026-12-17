<script setup lang="ts">
import { computed, onActivated, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Plus,
  ArrowUpRight,
  ArrowRight,
  Clock3,
  CheckCheck,
  CalendarDays,
  Bell,
  RotateCcw,
  CircleDot
} from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { api, dateTime, relativeTime } from '../services/client'
import type { Message, Page, Requirement } from '../../../shared/types'
import RequirementTable from '../components/RequirementTable.vue'
import EmptyState from '../components/EmptyState.vue'
const app = useApp()
const router = useRouter()
const items = ref<Requirement[]>([])
const messages = ref<Message[]>([])
const schedule = ref<Requirement[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(true)
const error = ref('')
const cards = computed(() => [
  {
    label: '待审批',
    value: app.summary.pending,
    color: 'amber',
    icon: Clock3,
    status: 'PENDING_APPROVAL',
    note: app.isLeader ? '等待你的审批' : '等待负责人审批'
  },
  {
    label: '已驳回',
    value: app.summary.rejected,
    color: 'red',
    icon: RotateCcw,
    status: 'REJECTED',
    note: '完善内容后重新提需'
  },
  {
    label: '待评审',
    value: app.summary.review,
    color: 'purple',
    icon: CircleDot,
    status: 'review',
    note: '等待与团队对齐方案'
  },
  {
    label: '已评审',
    value: app.summary.reviewed,
    color: 'green',
    icon: CheckCheck,
    status: 'REVIEWED',
    note: '方案已完成评审'
  }
])
const subtitle = computed(() =>
  app.isProduct
    ? '个人工作台 · 本人需求的全部状态'
    : app.isLeader
      ? '审批工作台 · 团队需求的最新进展'
      : '协作工作台 · 查看可参与的需求评审'
)
let sequence = 0
async function load() {
  const request = ++sequence
  loading.value = true
  error.value = ''
  try {
    const [list, notices, reviews] = await Promise.all([
      api<Page<Requirement>>('requirements', { page: page.value, pageSize: 4 }),
      api<Page<Message>>('notifications', { page: 1, pageSize: 2 }),
      api<Page<Requirement>>('requirements', { scope: 'review', pageSize: 100 })
    ])
    if (request !== sequence) return
    items.value = list.items
    total.value = list.total
    messages.value = notices.items
    schedule.value = reviews.items
      .filter((r) => r.reviewScheduledAt)
      .sort((a, b) => Date.parse(a.reviewScheduledAt) - Date.parse(b.reviewScheduledAt))
      .slice(0, 1)
  } catch (e) {
    if (request === sequence) error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    if (request === sequence) loading.value = false
  }
}
onActivated(load)
watch(() => app.revision, load)
watch(page, load)
</script>
<template>
  <div class="page dashboard-page">
    <div class="page-heading">
      <div>
        <div class="page-overline">WORKSPACE OVERVIEW</div>
        <h1>{{ app.user?.name }}，让每个需求清晰向前</h1>
        <p>{{ subtitle }}</p>
      </div>
      <el-button v-if="app.isProduct" type="primary" @click="router.push('/requirements/new')"
        ><Plus :size="15" />提交需求</el-button
      ><el-button v-else-if="app.isLeader" type="primary" @click="router.push('/approvals')"
        >处理待审批<ArrowRight :size="15"
      /></el-button>
    </div>
    <EmptyState
      v-if="error"
      type="error"
      title="工作台加载失败"
      :description="error"
      retry
      @retry="load"
    />
    <template v-else
      ><div class="metrics-grid">
        <button
          v-for="card in cards"
          :key="card.label"
          class="statistic-card"
          @click="router.push({ path: '/requirements', query: { status: card.status } })"
        >
          <div class="statistic-label">
            <span><i :class="card.color"></i>{{ card.label }}</span
            ><component :is="card.icon" :size="16" :class="card.color" />
          </div>
          <div class="statistic-value">
            {{ String(card.value).padStart(2, '0') }}<ArrowUpRight :size="17" />
          </div>
          <div class="statistic-note">{{ card.note }}</div>
        </button>
      </div>
      <section class="recent-section">
        <div class="section-heading">
          <div>
            <h2>
              最近的需求<span class="section-count">{{ total }}</span>
            </h2>
            <p>关注每一次进展 · 按提交时间倒序</p>
          </div>
          <el-button @click="router.push('/requirements')"
            >查看全部<ArrowUpRight :size="14"
          /></el-button>
        </div>
        <div class="table-card">
          <RequirementTable
            :items="items"
            :loading="loading"
            @open="(row) => router.push(`/requirements/${row.id}`)"
          />
          <div class="table-footer">
            <span>当前权限范围 · 共 {{ total }} 条</span
            ><el-pagination
              v-model:current-page="page"
              :page-size="4"
              :total="total"
              layout="prev, pager, next"
              small
            />
          </div>
        </div>
      </section>
      <div class="updates-grid">
        <section class="panel dashboard-update">
          <div class="panel-heading">
            <div>
              <Bell :size="16" />
              <h3>消息与提醒</h3>
              <span v-if="app.unread" class="small-count">{{ app.unread }}</span>
            </div>
            <button class="icon-button" aria-label="查看消息中心" @click="router.push('/messages')">
              <ArrowUpRight :size="16" />
            </button>
          </div>
          <div v-if="messages.length" class="dashboard-notices">
            <button
              v-for="m in messages"
              :key="m.notificationId"
              @click="router.push(`/requirements/${m.requirementId}`)"
            >
              <i :class="{ read: m.read }"></i
              ><span
                ><strong>{{ m.title }}</strong
                ><span>{{ m.body }}</span></span
              ><small>{{ relativeTime(m.createdAt) }}</small>
            </button>
          </div>
          <div v-else class="panel-empty">暂无新消息，一切井然有序。</div>
        </section>
        <section class="panel dashboard-update schedule-panel">
          <div class="panel-heading">
            <div>
              <CalendarDays :size="16" />
              <h3>最近评审排期</h3>
            </div>
            <span class="subtle-tag">即将开始</span>
          </div>
          <button
            v-if="schedule[0]"
            class="schedule-preview"
            @click="router.push(`/requirements/${schedule[0].id}`)"
          >
            <div class="calendar-tile">
              <span>{{ new Date(schedule[0].reviewScheduledAt).getMonth() + 1 }} 月</span
              ><strong>{{ new Date(schedule[0].reviewScheduledAt).getDate() }}</strong>
            </div>
            <div>
              <strong>{{ dateTime(schedule[0].reviewScheduledAt) }}</strong>
              <p>{{ schedule[0].title }}</p>
              <span
                >第 {{ schedule[0].roundNo || 1 }} 次评审 · {{ schedule[0].applicantName }}</span
              >
            </div>
            <ArrowUpRight :size="16" />
          </button>
          <div v-else class="panel-empty">暂无待评审的需求</div>
        </section>
      </div>
      <div class="page-bottom-note">
        <span class="online-dot"></span>所有数据均在当前角色的授权范围内展示
      </div></template
    >
  </div>
</template>
