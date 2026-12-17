<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Moon,
  Sun,
  Monitor,
  Check,
  Bell,
  Settings2,
  UserRound,
  ShieldCheck,
  Info
} from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { bridge } from '../services/client'
import { roleLabels, type Preferences } from '../../../shared/types'
const app = useApp()
const tab = ref('appearance')
const saving = ref(false)
const tabs = [
  { key: 'appearance', label: '外观', icon: Monitor },
  { key: 'notifications', label: '通知', icon: Bell },
  { key: 'client', label: '客户端', icon: Settings2 },
  { key: 'profile', label: '个人信息', icon: UserRound }
]
const themes = [
  { value: 'dark' as const, label: '暗黑主题', description: '专注工作，减少视觉干扰', icon: Moon },
  { value: 'light' as const, label: '浅色主题', description: '明亮清晰，轻松浏览信息', icon: Sun },
  {
    value: 'system' as const,
    label: '跟随系统',
    description: '随操作系统外观自动切换',
    icon: Monitor
  }
]
async function save(patch: Partial<Preferences>) {
  if (saving.value) return
  saving.value = true
  try {
    await app.savePreferences(patch)
    ElMessage.success('设置已保存')
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '设置保存失败')
  } finally {
    saving.value = false
  }
}
</script>
<template>
  <div class="page settings-page">
    <div class="page-heading">
      <div>
        <div class="page-overline">PREFERENCES</div>
        <h1>系统设置</h1>
        <p>让 Mass 更符合你的工作习惯。</p>
      </div>
      <span class="subtle-tag">个人偏好</span>
    </div>
    <div class="settings-tabs">
      <button
        v-for="t in tabs"
        :key="t.key"
        :class="{ active: tab === t.key }"
        @click="tab = t.key"
      >
        <component :is="t.icon" :size="15" />{{ t.label }}
      </button>
    </div>
    <section v-if="tab === 'appearance'" class="panel settings-panel">
      <h2>外观</h2>
      <p class="secondary">立即切换主题，不关闭标签页，也不会丢失填写内容。</p>
      <div class="theme-options">
        <button
          v-for="theme in themes"
          :key="theme.value"
          :class="['theme-option', theme.value, { selected: app.prefs.theme === theme.value }]"
          :disabled="saving"
          @click="save({ theme: theme.value })"
        >
          <div class="theme-preview">
            <div class="mini-rail"><i></i><i></i><i></i></div>
            <div class="mini-sidebar"><b></b><i></i><i></i><i></i></div>
            <div class="mini-main">
              <div></div>
              <section><i></i><i></i><i></i></section>
              <p></p>
              <p></p>
              <p></p>
            </div>
          </div>
          <div class="theme-option-label">
            <component :is="theme.icon" :size="16" /><strong>{{ theme.label }}</strong
            ><span class="toolbar-spacer"></span
            ><span v-if="app.prefs.theme === theme.value" class="theme-selected"
              ><Check :size="13"
            /></span>
          </div>
          <p>{{ theme.description }}</p>
        </button>
      </div>
      <div class="settings-footnote"><Info :size="14" />主题偏好会保存在当前设备上。</div>
    </section>
    <section v-else-if="tab === 'notifications'" class="panel settings-panel">
      <h2>消息通知</h2>
      <p class="secondary">重要进展及时知晓，工作节奏由你掌握。</p>
      <div class="settings-row">
        <div>
          <strong>桌面通知</strong>
          <p>新需求、审批结果、加急和超时通过系统通知提醒。</p>
        </div>
        <el-switch
          :model-value="app.prefs.desktopNotifications"
          :disabled="saving"
          aria-label="桌面通知"
          @change="(value: string | number | boolean) => save({ desktopNotifications: !!value })"
        />
      </div>
      <div class="settings-row">
        <div>
          <strong>通知声音</strong>
          <p>桌面通知到达时播放系统提示音。</p>
        </div>
        <el-switch
          :model-value="app.prefs.notificationSound"
          :disabled="saving || !app.prefs.desktopNotifications"
          aria-label="通知声音"
          @change="(value: string | number | boolean) => save({ notificationSound: !!value })"
        />
      </div>
      <div class="notice neutral">
        <Info :size="16" />系统通知权限与勿扰模式会影响桌面提醒。站内消息会持续保留。
      </div>
      <div v-if="bridge.environment.platform === 'browser'" class="field-hint">
        浏览器预览可保存偏好，原生通知请在 Electron 客户端中验证。
      </div>
    </section>
    <section v-else-if="tab === 'client'" class="panel settings-panel">
      <h2>客户端行为</h2>
      <p class="secondary">配置窗口和后台运行方式。</p>
      <div class="settings-row">
        <div>
          <strong>关闭窗口后继续运行</strong>
          <p>关闭时隐藏到 Windows 托盘或 macOS 菜单栏，继续接收提醒。</p>
        </div>
        <el-switch
          :model-value="app.prefs.closeToTray"
          :disabled="saving || bridge.environment.platform === 'browser'"
          aria-label="关闭后继续运行"
          @change="(value: string | number | boolean) => save({ closeToTray: !!value })"
        />
      </div>
      <div class="settings-row">
        <div>
          <strong>开机自动启动</strong>
          <p>登录系统后自动打开 Mass，需在安装后的客户端中生效。</p>
        </div>
        <el-switch
          :model-value="app.prefs.launchAtLogin"
          :disabled="saving || bridge.environment.platform === 'browser'"
          aria-label="开机自动启动"
          @change="(value: string | number | boolean) => save({ launchAtLogin: !!value })"
        />
      </div>
      <div class="notice neutral">
        <Info :size="16" />从托盘菜单选择「退出 Mass」会结束进程。完全退出后不再接收桌面提醒。
      </div>
      <div class="about-mass">
        <div class="brand-mark">M<span></span></div>
        <div>
          <strong>Mass · 项目质量平台</strong>
          <p>
            V0.0.1 ·
            {{
              bridge.environment.platform === 'browser'
                ? '浏览器预览'
                : bridge.environment.platform === 'darwin'
                  ? 'macOS'
                  : 'Windows'
            }}
          </p>
        </div>
      </div>
    </section>
    <section v-else class="panel settings-panel">
      <h2>个人信息</h2>
      <p class="secondary">账号与角色由公司统一管理。</p>
      <div class="profile-overview">
        <span class="avatar large-avatar">{{ app.user?.name?.slice(0, 1) }}</span>
        <div>
          <strong>{{ app.user?.name }}</strong><span>{{
            app.user && roleLabels[app.user.role]
          }}</span>
        </div>
        <span class="profile-verified"><ShieldCheck :size="14" />已登录</span>
      </div>
      <dl class="profile-fields">
        <dt>账号</dt>
        <dd>{{ app.user?.username || '—' }}</dd>
        <dt>姓名</dt>
        <dd>{{ app.user?.name }}</dd>
        <dt>当前角色</dt>
        <dd>{{ app.user && roleLabels[app.user.role] }}</dd>
        <dt>用户 ID</dt>
        <dd class="mono">{{ app.user?.id }}</dd>
      </dl>
      <div class="settings-footnote"><Info :size="14" />如需调整组织信息或权限，请联系管理员。</div>
    </section>
  </div>
</template>
