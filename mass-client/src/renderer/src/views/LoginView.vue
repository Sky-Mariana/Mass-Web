<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { FormInstance } from 'element-plus'
import { ArrowRight, ShieldCheck, CircleCheck, AlertCircle } from 'lucide-vue-next'
import { api, bridge } from '../services/client'
import WindowTitleBar from '../components/WindowTitleBar.vue'
import { useApp } from '../stores/app'
import type { User } from '../../../shared/types'
const app = useApp()
const route = useRoute()
const router = useRouter()
const form = reactive({ username: '', password: '' })
const formRef = ref<FormInstance>()
const loading = ref(false)
const error = ref('')
async function submit() {
  if (loading.value || !(await formRef.value?.validate().catch(() => false))) return
  loading.value = true
  error.value = ''
  try {
    const result = await api<{ user: User }>('login', form)
    app.user = result.user
    await app.refresh().catch(() => {})
    const redirect =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/dashboard'
    await router.replace(redirect)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>
<template>
  <div class="login-page">
    <WindowTitleBar
      variant="login"
      :platform="bridge.environment.platform"
      @window-action="bridge.window"
    />
    <div class="login-body">
      <section class="login-story">
        <div class="eyebrow"><span class="online-dot"></span>让每个需求清晰向前</div>
        <h1>从一个好想法，<br />到一次好交付。</h1>
        <p>连接提需、审批与评审。<br />让每一次协作有迹可循，让每一步进展清晰可见。</p>
        <div class="workflow-illustration">
          <div class="workflow-line"></div>
          <div
            v-for="(step, index) in ['需求提报', '负责人审批', '需求评审']"
            :key="step"
            class="workflow-node"
          >
            <span
              ><CircleCheck v-if="index === 0" :size="19" /><span v-else>{{
                String(index + 1).padStart(2, '0')
              }}</span></span
            ><strong>{{ step }}</strong
            ><small>{{ ['记录业务诉求', '明确优先级', '对齐交付目标'][index] }}</small>
          </div>
        </div>
        <div class="login-story-note"><ShieldCheck :size="15" />企业内部工作空间 · 安全协作</div>
      </section>
      <section class="login-panel">
        <div class="login-form-content">
          <div class="login-form-mark"><span class="brand-mini">M</span></div>
          <h2>欢迎回来</h2>
          <p class="secondary">登录 Mass，继续推进你的需求。</p>
          <div v-if="route.query.expired" class="notice warning">
            <AlertCircle :size="16" />登录已过期，请重新登录
          </div>
          <div v-if="error" class="notice danger" role="alert">
            <AlertCircle :size="16" />{{ error }}
          </div>
          <el-form
            ref="formRef"
            :model="form"
            label-position="top"
            @submit.prevent="submit"
            class="login-form"
            size="large"
            ><el-form-item
              label="账号"
              prop="username"
              :rules="[{ required: true, message: '请输入账号', trigger: 'blur' }]"
              ><el-input
                v-model="form.username"
                placeholder="请输入账号"
                autocomplete="username"
                :disabled="loading" /></el-form-item
            ><el-form-item
              label="密码"
              prop="password"
              :rules="[{ required: true, message: '请输入密码', trigger: 'blur' }]"
              ><el-input
                v-model="form.password"
                type="password"
                placeholder="请输入密码"
                show-password
                autocomplete="current-password"
                :disabled="loading" /></el-form-item
            ><el-button type="primary" native-type="submit" :loading="loading" class="login-submit"
              >{{ loading ? '正在登录' : '登录工作空间'
              }}<ArrowRight v-if="!loading" :size="16" /></el-button
          ></el-form>
          <div class="login-keyboard">Enter 登录<span>·</span>Tab 切换焦点</div>
        </div>
      </section>
    </div>
    <footer class="login-footer">
      <span>Mass · 项目质量平台</span><span>让想法与交付，保持同频。</span>
    </footer>
  </div>
</template>
