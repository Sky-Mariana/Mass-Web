<script setup lang="ts">
import { computed, onActivated, onDeactivated, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowLeft,
  ArrowUpRight,
  FileText,
  CalendarDays,
  Clock3,
  Zap,
  Check,
  X,
  RotateCcw,
  Send,
  Info,
  CheckCircle2,
  CircleDot,
  RefreshCw
} from 'lucide-vue-next'
import { api, ApiError, bridge, dateTime, operationKey } from '../services/client'
import { useApp } from '../stores/app'
import type { Operation, Requirement } from '../../../shared/types'
import StatusBadge from '../components/StatusBadge.vue'
import EmptyState from '../components/EmptyState.vue'
const route = useRoute()
const router = useRouter()
const app = useApp()
const id = String(route.params.id)
const path = route.path
const item = ref<Requirement>()
const loading = ref(false)
const error = ref('')
const busy = ref(false)
const now = ref(Date.now())
const offset = ref(0)
const modal = ref<'reject' | 'review' | ''>('')
const reason = ref('')
const reasonError = ref('')
const reviewResult = ref<'PASSED' | 'FAILED'>('PASSED')
const writeError = ref('')
const pending = ref<{ op: Operation; payload: Record<string, unknown> }>()
const uncertain = ref(false)
let clock: ReturnType<typeof setInterval> | undefined
const cooldown = computed(() =>
  Math.max(
    0,
    Math.ceil(
      ((item.value?.nextAllowedAt ? Date.parse(item.value.nextAllowedAt) : 0) -
        now.value -
        offset.value) /
        1000
    )
  )
)
const history = computed(() => [...(item.value?.history || [])].reverse())
const detailTab = ref('overview')
const can = (action: string) => item.value?.availableActions.includes(action as never)
async function load() {
  loading.value = true
  error.value = ''
  try {
    item.value = await api<Requirement>('requirement', { id })
    app.openTab({ path, title: `${item.value.requirementNo} ${item.value.title}` })
  } catch (e) {
    error.value = e instanceof Error ? e.message : '需求加载失败'
  } finally {
    loading.value = false
  }
}
onActivated(() => {
  void load()
  clock = setInterval(() => {
    now.value = Date.now()
  }, 250)
})
onDeactivated(() => clearInterval(clock))
onUnmounted(() => clearInterval(clock))
watch(
  () => app.revision,
  () => {
    if (route.path === path && !busy.value) void load()
  }
)
async function run(op: Operation, extra: Record<string, unknown> = {}) {
  if (!item.value || busy.value) return
  pending.value = {
    op,
    payload: {
      id,
      submissionNo: item.value.submissionNo,
      ...(op !== 'urge' ? { rowVersion: item.value.rowVersion } : {}),
      operationKey: operationKey(),
      ...extra
    }
  }
  await execute()
}
async function execute() {
  if (!pending.value || busy.value) return
  busy.value = true
  writeError.value = ''
  try {
    const result = await api<Requirement | { serverTime: string; nextAllowedAt: string }>(
      pending.value.op,
      pending.value.payload
    )
    if (pending.value.op === 'urge' && 'nextAllowedAt' in result) {
      item.value!.nextAllowedAt = result.nextAllowedAt
      offset.value = Date.parse((result as { serverTime: string }).serverTime) - Date.now()
      now.value = Date.now()
    }
    modal.value = ''
    uncertain.value = false
    ElMessage.success(pending.value.op === 'urge' ? '已向产品负责人发送加急提醒' : '操作成功')
    pending.value = undefined
    await load()
    await app.changed()
  } catch (e) {
    writeError.value = e instanceof Error ? e.message : '操作失败'
    if (e instanceof ApiError) {
      uncertain.value = e.code === 503 || e.code >= 500
      if (e.code === 429 && e.data.nextAllowedAt) {
        item.value!.nextAllowedAt = String(e.data.nextAllowedAt)
        if (e.data.serverTime) offset.value = Date.parse(String(e.data.serverTime)) - Date.now()
      }
      if (e.code === 409) {
        modal.value = ''
        await load()
      }
    }
  } finally {
    busy.value = false
  }
}
async function approve() {
  try {
    await ElMessageBox.confirm(
      '通过后，该需求将进入待评审，研发和测试人员开始可见。',
      '确认通过审批？',
      { confirmButtonText: '确认通过', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  await run('approve')
}
function openReject() {
  reason.value = ''
  reasonError.value = ''
  writeError.value = ''
  modal.value = 'reject'
}
function openReview() {
  reason.value = ''
  reasonError.value = ''
  reviewResult.value = 'PASSED'
  writeError.value = ''
  modal.value = 'review'
}
async function confirmModal() {
  if (modal.value === 'reject') {
    if (!reason.value.trim()) {
      reasonError.value = '请填写驳回原因'
      return
    }
    await run('reject', { rejectionReason: reason.value.trim() })
  } else
    await run('reviewResult', {
      roundNo: item.value?.roundNo,
      result: reviewResult.value,
      resultNote: reason.value.trim()
    })
}
async function openDocument() {
  if (item.value && !(await bridge.openExternal(item.value.documentUrl)))
    ElMessage.warning('此文档域名尚未加入可信外链，请联系管理员配置')
}
</script>
<template>
  <div class="page detail-page" v-loading="loading && !item">
    <EmptyState
      v-if="error"
      type="error"
      title="暂时无法查看需求"
      :description="error"
      retry
      @retry="load"
    /><template v-else-if="item"
      ><div class="page-heading detail-heading">
        <div>
          <button class="back-link" @click="router.push('/requirements')">
            <ArrowLeft :size="14" />需求列表
          </button>
          <h1>{{ item.title }}</h1>
          <p class="detail-meta">
            <span class="mono">{{ item.requirementNo }}</span><i></i>{{ item.applicantName }}<i></i
            >{{ item.businessParty }}<i></i>{{ dateTime(item.latestSubmittedAt, true) }}
          </p>
        </div>
        <div class="heading-actions">
          <el-button
            v-if="can('urge')"
            :disabled="cooldown > 0 || uncertain"
            :loading="busy"
            @click="run('urge')"
            ><Zap :size="14" />{{ cooldown ? `${cooldown}s 后可再次加急` : '一键加急' }}</el-button
          ><el-button
            v-if="can('resubmit')"
            type="primary"
            @click="router.push(`/requirements/${id}/edit`)"
            ><RotateCcw :size="14" />修改并重新提需</el-button
          ><el-button v-if="can('reject')" :disabled="busy || uncertain" @click="openReject"
            ><X :size="14" />驳回</el-button
          ><el-button
            v-if="can('approve')"
            type="primary"
            :disabled="uncertain"
            :loading="busy"
            @click="approve"
            ><Check :size="14" />通过审批</el-button
          ><el-button
            v-if="can('review')"
            type="primary"
            :disabled="busy || uncertain"
            @click="openReview"
            ><CheckCircle2 :size="14" />录入评审结果</el-button
          >
        </div>
      </div>
      <div v-if="writeError && !modal" class="notice danger" role="alert">
        <Info :size="16" />
        <div>
          {{ writeError }}
          <p v-if="uncertain">操作结果尚未确认，请先刷新核对；重试将复用同一操作标识。</p>
        </div>
        <el-button v-if="uncertain" size="small" :loading="busy" @click="execute"
          >重试本次操作</el-button
        ><el-button size="small" @click="load">刷新状态</el-button>
      </div>
      <div class="detail-status-row">
        <StatusBadge :status="item.status" :round="item.roundNo" /><span
          v-if="item.urgeCount"
          class="tiny-flag urgent"
          ><Zap :size="12" />已加急 {{ item.urgeCount }} 次</span
        ><span v-if="item.overdue" class="tiny-flag overdue"><Clock3 :size="12" />审批已超时</span
        ><span class="muted">第 {{ item.submissionNo }} 次提交</span
        ><span class="toolbar-spacer"></span><span class="muted">{{ item.productLineName }}</span>
      </div>
      <div class="lifecycle-strip">
        <div
          v-for="(step, i) in ['需求提报', '负责人审批', '需求评审']"
          :key="step"
          :class="{
            complete:
              i === 0 ||
              (i === 1 &&
                ['PENDING_REVIEW', 'PENDING_RE_REVIEW', 'REVIEWED'].includes(item.status)) ||
              item.status === 'REVIEWED',
            current:
              (i === 1 && ['PENDING_APPROVAL', 'REJECTED'].includes(item.status)) ||
              (i === 2 && ['PENDING_REVIEW', 'PENDING_RE_REVIEW'].includes(item.status))
          }"
        >
          <span
            ><Check
              v-if="
                i === 0 ||
                (i === 1 &&
                  ['PENDING_REVIEW', 'PENDING_RE_REVIEW', 'REVIEWED'].includes(item.status)) ||
                item.status === 'REVIEWED'
              "
              :size="13"
            /><template v-else>{{ i + 1 }}</template></span
          >{{ step }}<i v-if="i < 2"></i>
        </div>
        <span class="future-lifecycle">研发 → 测试 → 验收 → 上线 <small>后续开放</small></span>
      </div>
      <div v-if="item.status === 'REJECTED'" class="notice danger rejection-notice">
        <Info :size="18" />
        <div>
          <strong>需求已驳回</strong>
          <p>{{ item.rejectionReason }}</p>
          <span>完善内容后可重新提交，需求编号及历史记录将保留。</span>
        </div>
      </div>
      <div class="detail-columns">
        <div class="detail-main">
          <section class="panel detail-business">
            <div class="panel-heading">
              <div>
                <FileText :size="16" />
                <h3>业务诉求</h3>
              </div>
            </div>
            <p class="business-demand">{{ item.businessDemand }}</p>
            <div class="document-link">
              <div class="document-icon"><FileText :size="19" /></div>
              <div>
                <span class="muted">需求文档</span
                ><button @click="openDocument">
                  {{ item.title }} / PRD<ArrowUpRight :size="14" />
                </button>
              </div>
              <button class="icon-button" aria-label="打开需求文档" @click="openDocument">
                <ArrowUpRight :size="17" />
              </button>
            </div>
          </section>
          <section v-if="app.isProduct || app.isLeader" class="panel detail-schedule">
            <div>
              <CalendarDays :size="17" /><span class="muted">预期上线时间</span
              ><strong class="mono"
                >{{ item.expectedLaunchStartDate }} <span>至</span>
                {{ item.expectedLaunchEndDate }}</strong
              >
            </div>
            <div>
              <Clock3 :size="17" /><span class="muted">首次评审排期</span
              ><strong class="mono">{{ dateTime(item.reviewScheduledAt, true) }}</strong>
            </div>
          </section>
          <section class="panel detail-history">
            <div class="local-tabs">
              <button :class="{ active: detailTab === 'overview' }" @click="detailTab = 'overview'">
                操作历史<span>{{ item.history.length }}</span></button
              ><button :class="{ active: detailTab === 'reviews' }" @click="detailTab = 'reviews'">
                评审记录<span>{{ item.reviewRounds.length }}</span></button
              ><button
                :class="{ active: detailTab === 'submissions' }"
                @click="detailTab = 'submissions'"
              >
                提交记录<span>{{ item.submissions.length }}</span>
              </button>
            </div>
            <div v-if="detailTab === 'overview'" class="timeline">
              <div v-for="(event, index) in history" :key="event.id" class="timeline-event">
                <div class="timeline-point" :class="{ latest: index === 0 }"></div>
                <strong>{{ event.title }}</strong>
                <p v-if="event.note" class="timeline-note">{{ event.note }}</p>
                <p>{{ event.actor }}<span>·</span>{{ dateTime(event.at, true) }}</p>
              </div>
            </div>
            <div v-else-if="detailTab === 'reviews'" class="history-records">
              <EmptyState
                v-if="!item.reviewRounds.length"
                title="暂无已录入的评审结果"
                description="提需人录入后，评审记录将在这里展示。"
              />
              <div
                v-for="round in [...item.reviewRounds].reverse()"
                :key="round.roundNo"
                class="history-record"
              >
                <div>
                  <strong>第 {{ round.roundNo }} 次评审</strong
                  ><span :class="round.result === 'PASSED' ? 'green' : 'red'">{{
                    round.result === 'PASSED' ? '通过' : '未通过'
                  }}</span>
                </div>
                <p v-if="round.resultNote">{{ round.resultNote }}</p>
                <small>{{ round.actor }} · {{ dateTime(round.recordedAt, true) }}</small>
              </div>
            </div>
            <div v-else class="history-records">
              <div
                v-for="s in [...item.submissions].reverse()"
                :key="s.submissionNo"
                class="history-record"
              >
                <div>
                  <strong>第 {{ s.submissionNo }} 次提交</strong
                  ><span
                    :class="
                      s.decision === 'APPROVED'
                        ? 'green'
                        : s.decision === 'REJECTED'
                          ? 'red'
                          : 'amber'
                    "
                    >{{
                      { PENDING: '待审批', APPROVED: '审批通过', REJECTED: '已驳回' }[s.decision]
                    }}</span
                  >
                </div>
                <p v-if="s.rejectionReason">{{ s.rejectionReason }}</p>
                <small>{{ dateTime(s.submittedAt, true) }}</small>
              </div>
            </div>
          </section>
        </div>
        <aside class="detail-aside">
          <section class="panel">
            <h3>需求信息</h3>
            <dl class="metadata-list">
              <dt>需求编号</dt>
              <dd class="mono">{{ item.requirementNo }}</dd>
              <dt>所属产线</dt>
              <dd>{{ item.productLineName }}</dd>
              <dt>业务方</dt>
              <dd>{{ item.businessParty }}</dd>
              <dt>提需人</dt>
              <dd>
                <span class="avatar tiny-avatar">{{ item.applicantName.slice(0, 1) }}</span>{{
                  item.applicantName
                }}
              </dd>
              <dt>当前提交批次</dt>
              <dd>第 {{ item.submissionNo }} 次</dd>
              <template v-if="item.roundNo"
                ><dt>当前评审轮次</dt>
                <dd>第 {{ item.roundNo }} 次</dd></template
              >
            </dl>
          </section>
          <div class="form-guide-note">
            <Info :size="15" />
            <p>
              {{
                can('review')
                  ? '你是本需求的提需人，可以录入本轮评审结果。不通过会进入下一轮评审。'
                  : app.isLeader
                    ? '审批通过后，需求将对研发及测试人员可见。驳回需填写具体原因。'
                    : '需求状态及可执行操作由服务端校验，历史记录持续保留。'
              }}
            </p>
          </div>
        </aside>
      </div>
      <el-dialog
        :model-value="!!modal"
        :title="modal === 'reject' ? '驳回需求' : `录入第 ${item.roundNo} 次评审结果`"
        width="480px"
        :close-on-click-modal="false"
        :before-close="
          (done: () => void) => {
            if (!busy && !uncertain) {
              modal = ''
              done()
            }
          }
        "
        @closed="reasonError = ''"
        ><p class="dialog-description">{{ item.requirementNo }} · {{ item.title }}</p>
        <template v-if="modal === 'review'"
          ><label class="dialog-label">评审结果</label
          ><el-radio-group
            v-model="reviewResult"
            :disabled="busy || uncertain"
            class="review-result-options"
            ><el-radio value="PASSED" border>通过评审</el-radio
            ><el-radio value="FAILED" border>未通过，进入下一轮</el-radio></el-radio-group
          ></template
        ><label class="dialog-label"
          >{{ modal === 'reject' ? '驳回原因' : '评审说明（选填）'
          }}<b v-if="modal === 'reject'"> *</b></label
        ><el-input
          v-model="reason"
          :disabled="busy || uncertain"
          type="textarea"
          :rows="5"
          maxlength="2000"
          show-word-limit
          :placeholder="
            modal === 'reject' ? '说明需要补充或调整的内容' : '记录评审结论、待完善内容…'
          "
          @input="reasonError = ''"
        />
        <p v-if="reasonError" class="field-error" role="alert">{{ reasonError }}</p>
        <div v-if="writeError" class="notice danger" role="alert">
          {{ writeError }}<span v-if="uncertain">重试将复用本次操作标识。</span>
        </div>
        <template #footer
          ><el-button :disabled="busy || uncertain" @click="modal = ''">取消</el-button
          ><el-button
            :type="modal === 'reject' ? 'danger' : 'primary'"
            :loading="busy"
            @click="uncertain ? execute() : confirmModal()"
            >{{
              uncertain ? '重试本次操作' : modal === 'reject' ? '确认驳回' : '保存评审结果'
            }}</el-button
          ></template
        ></el-dialog
      ></template
    >
  </div>
</template>
