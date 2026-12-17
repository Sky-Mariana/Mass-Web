<script setup lang="ts">
import { computed, onActivated, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Plus, RefreshCw, Filter, Check, X, AlertCircle, ArrowRight } from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { api, ApiError, operationKey } from '../services/client'
import { statuses, type Page, type Requirement, type Status } from '../../../shared/types'
import RequirementTable from '../components/RequirementTable.vue'
import EmptyState from '../components/EmptyState.vue'
const route = useRoute()
const router = useRouter()
const app = useApp()
const path = route.path
const scope = path === '/approvals' ? 'approval' : path === '/reviews' ? 'review' : 'all'
const filters = reactive({
  search: '',
  status: String(route.query.status || ''),
  page: 1,
  pageSize: 10
})
const items = ref<Requirement[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref('')
const selected = ref<Requirement[]>([])
const title = computed(() =>
  scope === 'approval'
    ? '待我审批'
    : scope === 'review'
      ? '待评审需求'
      : app.isProduct
        ? '我的需求'
        : '全部可见需求'
)
const description = computed(() =>
  scope === 'approval'
    ? '聚焦团队待办，及时确认每一个好想法。'
    : scope === 'review'
      ? '对齐业务诉求，让方案在协作中更清晰。'
      : '从提报到评审，跟进每个需求的完整进展。'
)
let sequence = 0
let timer: ReturnType<typeof setTimeout> | undefined
async function load() {
  const request = ++sequence
  loading.value = true
  error.value = ''
  selected.value = []
  try {
    const result = await api<Page<Requirement>>('requirements', {
      ...filters,
      status: filters.status === 'review' ? '' : filters.status,
      scope: filters.status === 'review' ? 'review' : scope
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
watch(
  () => app.revision,
  () => {
    if (route.path === path) void load()
  }
)
watch(
  () => route.fullPath,
  () => {
    if (route.path === path) {
      filters.status = String(route.query.status || '')
      filters.page = 1
      void load()
    }
  }
)
watch(
  () => filters.search,
  () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      filters.page = 1
      void load()
    }, 300)
  }
)
function filterChanged() {
  filters.page = 1
  void load()
}
type BatchItem = { id: string; submissionNo: number; rowVersion: string; operationKey: string }
type BatchResult = { id: string; success: boolean; message: string }
const rejectOpen = ref(false)
const rejectReason = ref('')
const reasonError = ref('')
const batchLoading = ref(false)
const resultOpen = ref(false)
const results = ref<BatchResult[]>([])
const batchError = ref('')
const pending = ref<{
  op: 'batchApprove' | 'batchReject'
  items: BatchItem[]
  rejectionReason: string
}>()
function selectionItems(rows: Requirement[]) {
  return rows.map((r) => ({
    id: r.id,
    submissionNo: r.submissionNo,
    rowVersion: r.rowVersion,
    operationKey: operationKey()
  }))
}
async function startApprove() {
  if (!selected.value.length) return
  try {
    await ElMessageBox.confirm(
      `将通过选中的 ${selected.value.length} 条需求，并通知提需人进入评审。`,
      '批量通过确认',
      { confirmButtonText: '确认通过', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  pending.value = { op: 'batchApprove', items: selectionItems(selected.value), rejectionReason: '' }
  await execute()
}
function startReject() {
  rejectReason.value = ''
  reasonError.value = ''
  rejectOpen.value = true
}
async function confirmReject() {
  if (!rejectReason.value.trim()) {
    reasonError.value = '请填写驳回原因'
    return
  }
  pending.value = {
    op: 'batchReject',
    items: selectionItems(selected.value),
    rejectionReason: rejectReason.value.trim()
  }
  rejectOpen.value = false
  await execute()
}
async function execute() {
  if (!pending.value || batchLoading.value) return
  batchLoading.value = true
  batchError.value = ''
  try {
    const next = await api<BatchResult[]>(pending.value.op, {
      items: pending.value.items,
      ...(pending.value.op === 'batchReject'
        ? { rejectionReason: pending.value.rejectionReason }
        : {})
    })
    results.value = next
    resultOpen.value = true
    await app.changed()
    await load()
  } catch (e) {
    batchError.value = e instanceof Error ? e.message : '批量操作失败'
  } finally {
    batchLoading.value = false
  }
}
async function retryFailed() {
  if (!pending.value) return
  const failed = new Set(results.value.filter((r) => !r.success).map((r) => r.id))
  const next: BatchItem[] = []
  for (const item of pending.value.items.filter((r) => failed.has(r.id))) {
    try {
      const current = await api<Requirement>('requirement', { id: item.id })
      next.push({ ...item, rowVersion: current.rowVersion, submissionNo: current.submissionNo })
    } catch {
      next.push(item)
    }
  }
  pending.value = { ...pending.value, items: next }
  resultOpen.value = false
  await execute()
}
</script>
<template>
  <div class="page list-page">
    <div class="page-heading">
      <div>
        <div class="page-overline">
          {{
            scope === 'approval'
              ? 'APPROVAL INBOX'
              : scope === 'review'
                ? 'REVIEW QUEUE'
                : 'REQUIREMENTS'
          }}
        </div>
        <h1>
          {{ title }}<span class="heading-count">{{ total }}</span>
        </h1>
        <p>{{ description }}</p>
      </div>
      <el-button v-if="app.isProduct" type="primary" @click="router.push('/requirements/new')"
        ><Plus :size="15" />提交需求</el-button
      >
    </div>
    <div v-if="scope === 'approval' && app.summary.overdue" class="notice warning">
      <AlertCircle :size="16" />{{ app.summary.overdue }} 条需求已超过 6
      小时未审批。加急与超时需求优先展示。
    </div>
    <div class="list-toolbar">
      <el-input
        v-model="filters.search"
        placeholder="搜索需求名称、编号或提需人"
        clearable
        class="search-input"
        aria-label="搜索需求"
        ><template #prefix><Search :size="15" /></template></el-input
      ><el-select
        v-if="scope !== 'approval'"
        v-model="filters.status"
        placeholder="全部状态"
        @change="filterChanged"
        class="status-select"
        aria-label="筛选状态"
        ><el-option label="全部状态" value="" /><el-option
          label="待评审（全部轮次）"
          value="review" /><el-option
          v-for="(label, value) in statuses"
          :key="value"
          :label="label"
          :value="value" /></el-select
      ><span class="toolbar-spacer"></span><span class="list-sort">提交时间倒序</span
      ><el-button class="refresh-button" aria-label="刷新列表" :loading="loading" @click="load"
        ><RefreshCw :size="15"
      /></el-button>
    </div>
    <div v-if="selected.length" class="batch-toolbar">
      <span
        >已选择 <strong>{{ selected.length }}</strong> 条需求</span
      ><span class="toolbar-spacer"></span
      ><el-button :loading="batchLoading" @click="startReject"><X :size="14" />批量驳回</el-button
      ><el-button type="primary" :loading="batchLoading" @click="startApprove"
        ><Check :size="14" />批量通过</el-button
      >
    </div>
    <div v-if="batchError" class="notice danger" role="alert">
      <AlertCircle :size="16" />
      <div>
        {{ batchError }}
        <p>请先核对操作结果。重试会复用本次操作标识。</p>
      </div>
      <el-button size="small" :loading="batchLoading" @click="execute">重试本次操作</el-button>
    </div>
    <EmptyState
      v-if="error"
      type="error"
      title="需求加载失败"
      :description="error"
      retry
      @retry="load"
    />
    <div v-else class="table-card list-table-card">
      <RequirementTable
        v-if="items.length || loading"
        :items="items"
        :loading="loading"
        :selection="scope === 'approval'"
        @open="(row) => router.push(`/requirements/${row.id}`)"
        @selection-change="(rows) => (selected = rows)"
      /><EmptyState
        v-else
        :type="filters.search ? 'search' : 'empty'"
        :title="filters.search ? '没有找到相关需求' : '暂无符合条件的需求'"
        :description="
          filters.search
            ? '试试其他关键词，或调整筛选条件。'
            : scope === 'approval'
              ? '当前没有等待你处理的需求。'
              : '新的需求会出现在这里。'
        "
        ><el-button
          v-if="app.isProduct && !filters.search"
          type="primary"
          @click="router.push('/requirements/new')"
          >提交第一个需求</el-button
        ></EmptyState
      >
      <div class="table-footer">
        <span>当前权限范围 · 共 {{ total }} 条</span
        ><el-pagination
          v-model:current-page="filters.page"
          v-model:page-size="filters.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="total"
          layout="sizes, prev, pager, next"
          small
          @current-change="load"
          @size-change="filterChanged"
        />
      </div>
    </div>
    <div class="page-bottom-note">
      <span class="online-dot"></span
      >{{ scope === 'approval' ? '仅展示当前分配给你审批的需求' : '列表内容依据当前账号权限展示' }}
    </div>
    <el-dialog v-model="rejectOpen" title="批量驳回需求" width="480px" :close-on-click-modal="false"
      ><p class="dialog-description">
        将驳回选中的 {{ selected.length }} 条需求。请说明原因，帮助提需人完善内容。
      </p>
      <label class="dialog-label">驳回原因 <b>*</b></label
      ><el-input
        v-model="rejectReason"
        type="textarea"
        :rows="5"
        maxlength="2000"
        show-word-limit
        placeholder="请输入具体的驳回原因"
        @input="reasonError = ''"
      />
      <p v-if="reasonError" class="field-error" role="alert">{{ reasonError }}</p>
      <template #footer
        ><el-button @click="rejectOpen = false">取消</el-button
        ><el-button type="danger" @click="confirmReject">确认驳回</el-button></template
      ></el-dialog
    ><el-dialog v-model="resultOpen" title="批量操作结果" width="560px"
      ><div class="batch-result-summary">
        <span class="green">成功 {{ results.filter((r) => r.success).length }} 条</span
        ><span :class="results.some((r) => !r.success) ? 'red' : 'muted'"
          >失败 {{ results.filter((r) => !r.success).length }} 条</span
        >
      </div>
      <div v-for="r in results" :key="r.id" class="batch-result-row">
        <span class="mono">MS-{{ r.id }}</span
        ><span :class="r.success ? 'green' : 'red'">{{ r.success ? '成功' : '失败' }}</span
        ><span class="secondary">{{ r.message }}</span>
      </div>
      <template #footer
        ><el-button
          v-if="results.some((r) => !r.success)"
          :loading="batchLoading"
          @click="retryFailed"
          >仅重试失败项</el-button
        ><el-button type="primary" @click="resultOpen = false">完成</el-button></template
      ></el-dialog
    >
  </div>
</template>
