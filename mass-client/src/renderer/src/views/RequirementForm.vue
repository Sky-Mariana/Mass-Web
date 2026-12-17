<script setup lang="ts">
import { computed, onActivated, onDeactivated, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { ArrowLeft, Send, FileText, Info, ShieldCheck } from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { api, ApiError, operationKey } from '../services/client'
import type { ProductLine, Requirement, RequirementForm } from '../../../shared/types'
import EmptyState from '../components/EmptyState.vue'
const route = useRoute()
const router = useRouter()
const app = useApp()
const path = route.path
const id = route.params.id as string | undefined
const editing = !!id
const formRef = ref<FormInstance>()
const lines = ref<ProductLine[]>([])
const original = ref<Requirement>()
const loading = ref(true)
const submitting = ref(false)
const loadError = ref('')
const submitError = ref('')
const baseline = ref('')
const key = ref(operationKey())
const uncertain = ref(false)
const form = reactive<RequirementForm>({
  productLineId: '',
  title: '',
  businessParty: '',
  businessDemand: '',
  documentUrl: '',
  expectedLaunchStartDate: '',
  expectedLaunchEndDate: '',
  reviewScheduledAt: ''
})
const dates = computed({
  get: () =>
    form.expectedLaunchStartDate ? [form.expectedLaunchStartDate, form.expectedLaunchEndDate] : [],
  set: (v: string[] | null) => {
    form.expectedLaunchStartDate = v?.[0] || ''
    form.expectedLaunchEndDate = v?.[1] || ''
  }
})
const leader = computed(() => {
  const line = lines.value.find((l) => l.id === form.productLineId)
  return line ? line.leaderName || `ID ${line.leaderId}` : '选择产线后自动确定'
})
const rules: FormRules = {
  productLineId: [{ required: true, message: '请选择所属产线', trigger: 'change' }],
  title: [
    { required: true, whitespace: true, message: '请输入需求名称', trigger: 'blur' },
    { max: 200, message: '需求名称不超过200字', trigger: 'blur' }
  ],
  businessParty: [{ required: true, whitespace: true, message: '请输入业务方', trigger: 'blur' }],
  businessDemand: [
    { required: true, whitespace: true, message: '请说明业务诉求和预期效果', trigger: 'blur' }
  ],
  documentUrl: [
    { required: true, message: '请输入需求文档链接', trigger: 'blur' },
    {
      validator: (_r, value, callback) => {
        try {
          const u = new URL(value)
          callback(
            ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password
              ? undefined
              : new Error('仅支持有效的 HTTP(S) 链接')
          )
        } catch {
          callback(new Error('请输入有效的 HTTP(S) 链接'))
        }
      },
      trigger: 'blur'
    }
  ],
  expectedLaunchStartDate: [
    {
      validator: (_r, _v, cb) =>
        cb(
          form.expectedLaunchStartDate &&
            form.expectedLaunchEndDate &&
            form.expectedLaunchStartDate <= form.expectedLaunchEndDate
            ? undefined
            : new Error('请选择完整的上线日期范围')
        ),
      trigger: 'change'
    }
  ],
  reviewScheduledAt: [{ required: true, message: '请选择评审排期', trigger: 'change' }]
}
const serialize = () => JSON.stringify(form)
watch(
  form,
  () => {
    if (baseline.value) {
      app.dirty[path] = serialize() !== baseline.value
      if (!uncertain.value) key.value = operationKey()
    }
  },
  { deep: true }
)
let initialized = false
onActivated(async () => {
  if (initialized) return
  loading.value = true
  loadError.value = ''
  try {
    lines.value = await api<ProductLine[]>('productLines')
    if (editing) {
      const r = await api<Requirement>('requirement', { id })
      if (!r.availableActions.includes('resubmit')) throw new Error('此需求当前不可修改并重新提需')
      original.value = r
      for (const k of Object.keys(form) as (keyof RequirementForm)[]) form[k] = r[k]
      const d = new Date(r.reviewScheduledAt)
      form.reviewScheduledAt = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`
    } else if (lines.value.length === 1) form.productLineId = lines.value[0]!.id
    baseline.value = serialize()
    initialized = true
    app.dirty[path] = false
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
})
async function cancel() {
  if (app.dirty[path]) {
    try {
      await ElMessageBox.confirm('尚未提交的内容将丢失。', '放弃当前编辑？', {
        confirmButtonText: '放弃编辑',
        cancelButtonText: '继续编辑',
        type: 'warning'
      })
    } catch {
      return
    }
  }
  const target = app.removeTab(path)
  await router.push(target)
}
async function submit() {
  if (submitting.value || !(await formRef.value?.validate().catch(() => false))) return
  submitting.value = true
  submitError.value = ''
  try {
    const payload = {
      ...form,
      reviewScheduledAt: new Date(form.reviewScheduledAt.replace(' ', 'T')).toISOString(),
      operationKey: key.value,
      ...(original.value
        ? {
            id: original.value.id,
            submissionNo: original.value.submissionNo,
            rowVersion: original.value.rowVersion
          }
        : {})
    }
    const saved = await api<Requirement>(editing ? 'resubmit' : 'create', payload)
    app.dirty[path] = false
    app.removeTab(path)
    await app.changed()
    await router.push(`/requirements/${saved.id}`)
    ElMessage.success(editing ? '已重新提交审批' : '需求提交成功，已通知产品负责人')
  } catch (e) {
    submitError.value = e instanceof Error ? e.message : '提交失败'
    if (e instanceof ApiError) {
      uncertain.value = e.code === 503 || e.code >= 500
      if (e.code === 409) {
        try {
          original.value = await api<Requirement>('requirement', { id })
          if (!original.value.availableActions.includes('resubmit'))
            loadError.value = '需求状态已变更，当前不可重新提需。请返回详情查看。'
        } catch {}
      }
    }
  } finally {
    submitting.value = false
  }
}
</script>
<template>
  <div class="page form-page">
    <div class="page-heading">
      <div>
        <button class="back-link" @click="cancel"><ArrowLeft :size="14" />返回工作空间</button>
        <h1>{{ editing ? '修改并重新提需' : '新建需求' }}</h1>
        <p>清晰描述业务诉求，让每一次协作有据可依。</p>
      </div>
      <span class="subtle-tag"><FileText :size="13" />需求提报</span>
    </div>
    <EmptyState v-if="loadError" type="error" title="暂时无法编辑" :description="loadError"
      ><el-button @click="router.push(id ? `/requirements/${id}` : '/requirements')"
        >返回需求</el-button
      ></EmptyState
    >
    <div v-else v-loading="loading" class="form-layout">
      <section class="panel requirement-form-panel">
        <div class="form-section-title">
          <span>01</span>
          <div>
            <h3>需求信息</h3>
            <p>带 <b>*</b> 的信息为必填项</p>
          </div>
        </div>
        <div v-if="original?.rejectionReason" class="notice danger rejection-notice">
          <Info :size="17" />
          <div>
            <strong>上次驳回原因</strong>
            <p>{{ original.rejectionReason }}</p>
          </div>
        </div>
        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          label-position="top"
          :disabled="submitting || uncertain"
          class="requirement-form"
          @submit.prevent="submit"
          ><el-form-item label="所属产线" prop="productLineId"
            ><el-select v-model="form.productLineId" placeholder="请选择你要提需的产线"
              ><el-option v-for="line in lines" :key="line.id" :label="line.name" :value="line.id"
            /></el-select>
            <div class="field-hint">审批负责人：{{ leader }}</div></el-form-item
          ><el-form-item label="需求名称" prop="title"
            ><el-input
              v-model="form.title"
              placeholder="用一句话概括你的需求"
              maxlength="200"
              show-word-limit
          /></el-form-item>
          <div class="form-two-columns">
            <el-form-item label="业务方" prop="businessParty"
              ><el-input
                v-model="form.businessParty"
                placeholder="如：内容运营"
                maxlength="200" /></el-form-item
            ><el-form-item label="预期上线时间范围" prop="expectedLaunchStartDate" required
              ><el-date-picker
                v-model="dates"
                type="daterange"
                range-separator="至"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                value-format="YYYY-MM-DD"
            /></el-form-item>
          </div>
          <el-form-item label="业务诉求" prop="businessDemand"
            ><el-input
              v-model="form.businessDemand"
              type="textarea"
              :rows="5"
              placeholder="描述当前问题、使用场景、预期效果与验收标准…"
              maxlength="20000"
              show-word-limit /></el-form-item
          ><el-form-item label="需求文档链接" prop="documentUrl"
            ><el-input v-model="form.documentUrl" placeholder="https://…" />
            <div class="field-hint">请填写团队可访问的完整文档链接</div></el-form-item
          >
          <div class="form-two-columns">
            <el-form-item label="首次评审排期" prop="reviewScheduledAt"
              ><el-date-picker
                v-model="form.reviewScheduledAt"
                type="datetime"
                placeholder="选择日期和时间"
                format="YYYY-MM-DD HH:mm"
                value-format="YYYY-MM-DD HH:mm:ss" /></el-form-item
            ><el-form-item label="提需人"
              ><el-input :model-value="app.user?.name" disabled
            /></el-form-item></div
        ></el-form>
        <div v-if="submitError" class="notice danger" role="alert">
          <Info :size="16" />{{ submitError
          }}<span v-if="uncertain"
            >请先核对需求列表中的提交结果；确认未成功后可使用同一操作重试。</span
          >
        </div>
        <div class="form-actions">
          <span><ShieldCheck :size="13" />录入阶段信息仅产品侧可见</span
          ><el-button @click="cancel" :disabled="submitting">取消</el-button
          ><el-button type="primary" :loading="submitting" @click="submit"
            ><Send :size="14" />{{
              uncertain ? '使用原操作重试' : editing ? '重新提交审批' : '提交需求'
            }}</el-button
          >
        </div>
      </section>
      <aside class="form-guide">
        <div class="panel">
          <h3>接下来会发生什么</h3>
          <div
            v-for="(step, i) in [
              { title: '提交需求', text: '完整记录业务诉求和评审排期' },
              { title: '负责人审批', text: '系统通知对应产线负责人确认' },
              { title: '进入需求评审', text: '审批通过后，研发与测试可参与评审' }
            ]"
            :key="step.title"
            class="guide-step"
          >
            <span>{{ i + 1 }}</span>
            <div>
              <strong>{{ step.title }}</strong>
              <p>{{ step.text }}</p>
            </div>
          </div>
        </div>
        <div class="form-guide-note">
          <Info :size="15" />
          <p>
            提交后进入「待审批」。如被驳回，可查看原因、修改内容并重新提需，历史记录会持续保留。
          </p>
        </div>
      </aside>
    </div>
  </div>
</template>
