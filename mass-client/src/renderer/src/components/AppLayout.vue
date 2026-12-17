<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import {
  LayoutDashboard,
  Layers2,
  Code2,
  FlaskConical,
  ClipboardCheck,
  Rocket,
  Bell,
  Settings2,
  X,
  Plus,
  ChevronDown,
  LogOut,
  Command,
  CircleHelp,
  CircleDot
} from 'lucide-vue-next'
import { useApp } from '../stores/app'
import { bridge } from '../services/client'
import WindowTitleBar from './WindowTitleBar.vue'
import { roleLabels, type Status } from '../../../shared/types'
const app = useApp()
const route = useRoute()
const router = useRouter()
const scroller = ref<HTMLElement>()
const scrollPositions = new Map<string, number>()
watch(
  () => route.path,
  (next, previous) => {
    if (scroller.value) scrollPositions.set(previous, scroller.value.scrollTop)
    void nextTick(() => {
      if (scroller.value) scroller.value.scrollTop = scrollPositions.get(next) || 0
    })
  }
)
const modules = [
  { icon: LayoutDashboard, label: '工作台', path: '/dashboard' },
  { icon: Layers2, label: '产品管理', path: '/requirements' },
  { icon: Code2, label: '研发 · 暂未开放', path: '/unavailable/development' },
  { icon: FlaskConical, label: '测试 · 暂未开放', path: '/unavailable/testing' },
  { icon: ClipboardCheck, label: '验收 · 暂未开放', path: '/unavailable/acceptance' },
  { icon: Rocket, label: '上线 · 暂未开放', path: '/unavailable/release' }
]
const counts = computed(() => [
  { label: '待审批', value: app.summary.pending, status: 'PENDING_APPROVAL', color: 'amber' },
  { label: '待评审', value: app.summary.review, status: 'review', color: 'purple' },
  { label: '已驳回', value: app.summary.rejected, status: 'REJECTED', color: 'red' },
  { label: '已评审', value: app.summary.reviewed, status: 'REVIEWED', color: 'green' }
])
const avatar = computed(() => app.user?.name?.slice(0, 1))
const currentModule = computed(
  () =>
    route.path.startsWith('/requirements') ||
    route.path === '/approvals' ||
    route.path === '/reviews'
)
async function closeTab(path: string) {
  if (path === '/dashboard') return
  if (app.dirty[path]) {
    try {
      await ElMessageBox.confirm('关闭后，尚未提交的内容将丢失。', '放弃未保存的内容？', {
        confirmButtonText: '放弃并关闭',
        cancelButtonText: '继续编辑',
        type: 'warning'
      })
    } catch {
      return
    }
  }
  const target = app.removeTab(path)
  if (route.path === path) await router.push(target)
}
async function logout() {
  try {
    await ElMessageBox.confirm(
      Object.values(app.dirty).some(Boolean)
        ? '存在未提交的表单，退出后将丢失填写内容。'
        : '退出后需要重新登录才能访问工作空间。',
      '退出登录',
      { confirmButtonText: '退出登录', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  await app.logout()
  await router.replace('/login')
}
</script>
<template>
  <div class="desktop-shell">
    <WindowTitleBar :platform="bridge.environment.platform" @window-action="bridge.window" />
    <div class="workspace">
      <aside class="primary-sidebar">
        <router-link to="/dashboard" class="brand-mark" aria-label="Mass 工作台"
          >M<span></span
        ></router-link>
        <div class="rail-group">
          <el-tooltip
            v-for="(m, index) in modules"
            :key="m.path"
            :content="m.label"
            placement="right"
            :show-after="350"
            ><router-link
              :to="m.path"
              class="rail-item"
              :class="{
                active:
                  index === 0
                    ? route.path === '/dashboard'
                    : index === 1
                      ? currentModule
                      : route.path === m.path,
                unavailable: index > 1
              }"
              :aria-label="m.label"
              ><component :is="m.icon" :size="20" :stroke-width="1.65" /></router-link
          ></el-tooltip>
        </div>
        <div class="rail-bottom">
          <el-tooltip content="消息中心" placement="right"
            ><router-link
              to="/messages"
              class="rail-item"
              :class="{ active: route.path === '/messages' }"
              aria-label="消息中心"
              ><Bell :size="20" /><span
                v-if="app.unread"
                class="unread-dot"
              ></span></router-link></el-tooltip
          ><el-tooltip content="系统设置" placement="right"
            ><router-link
              to="/settings"
              class="rail-item"
              :class="{ active: route.path === '/settings' }"
              aria-label="系统设置"
              ><Settings2 :size="20" /></router-link></el-tooltip
          ><el-dropdown trigger="click" @command="logout"
            ><button class="avatar rail-avatar" aria-label="用户菜单">{{ avatar }}</button
            ><template #dropdown
              ><el-dropdown-menu
                ><el-dropdown-item disabled
                  >{{ app.user?.name }} ·
                  {{ app.user && roleLabels[app.user.role] }}</el-dropdown-item
                ><el-dropdown-item command="logout" divided
                  ><LogOut :size="14" />退出登录</el-dropdown-item
                ></el-dropdown-menu
              ></template
            ></el-dropdown
          >
        </div>
      </aside>
      <aside class="secondary-sidebar">
        <div class="workspace-brand">
          <div class="brand-row">
            <strong>Mass</strong><span class="workspace-tag">WORKSPACE</span>
          </div>
          <span>项目质量平台</span>
        </div>
        <router-link
          to="/dashboard"
          class="side-nav dashboard-nav"
          :class="{ active: route.path === '/dashboard' }"
          ><LayoutDashboard :size="16" />工作台</router-link
        >
        <div class="nav-section-label">产品管理</div>
        <router-link
          to="/requirements"
          class="side-nav"
          :class="{ active: route.path === '/requirements' && !route.query.status }"
          ><Layers2 :size="16" />{{ app.isProduct ? '我的需求' : '全部可见需求'
          }}<span class="nav-count">{{ app.summary.total }}</span></router-link
        ><router-link
          v-if="app.isLeader"
          to="/approvals"
          class="side-nav"
          :class="{ active: route.path === '/approvals' }"
          ><CircleDot :size="15" />待我审批<span class="nav-count">{{
            app.summary.pending
          }}</span></router-link
        ><router-link
          v-if="!app.isProduct && !app.isLeader"
          to="/reviews"
          class="side-nav"
          :class="{ active: route.path === '/reviews' }"
          ><CircleDot :size="15" />待评审需求<span class="nav-count">{{
            app.summary.review
          }}</span></router-link
        ><router-link
          v-for="c in counts"
          :key="c.status"
          :to="{ path: '/requirements', query: { status: c.status } }"
          class="side-nav status-nav"
          :class="{ active: route.path === '/requirements' && route.query.status === c.status }"
          ><i :class="c.color"></i>{{ c.label
          }}<span class="nav-count">{{ c.value }}</span></router-link
        >
        <div class="sidebar-spacer"></div>
        <div v-if="app.isProduct" class="sidebar-tip">
          <span class="shortcut-icon"><Plus :size="14" /></span><span>让好想法，有序发生</span>
        </div>
        <div class="sidebar-profile">
          <div class="profile-name">
            {{ app.user?.name }}<span>{{ app.user && roleLabels[app.user.role] }}</span>
          </div>
          <div class="profile-version"><span class="online-dot"></span>V0.0.1 · 内部工作空间</div>
        </div>
      </aside>
      <main class="main-region">
        <nav class="tab-bar" aria-label="打开的页面">
          <div class="tab-scroll">
            <div
              v-for="tab in app.tabs"
              :key="tab.path"
              class="workspace-tab"
              :class="{ active: route.path === tab.path }"
            >
              <button class="tab-label" @click="router.push(tab.path)">
                <LayoutDashboard v-if="tab.path === '/dashboard'" :size="14" /><Layers2
                  v-else
                  :size="14"
                /><span>{{ tab.title }}</span
                ><i v-if="app.dirty[tab.path]" class="dirty-dot"></i></button
              ><button
                v-if="tab.path !== '/dashboard'"
                class="tab-close"
                :aria-label="`关闭${tab.title}`"
                @click="closeTab(tab.path)"
              >
                <X :size="12" />
              </button>
            </div>
          </div>
          <button
            v-if="app.isProduct"
            class="tab-add"
            aria-label="新建需求"
            @click="router.push('/requirements/new')"
          >
            <Plus :size="16" />
          </button>
        </nav>
        <div ref="scroller" class="page-scroll">
          <router-view v-slot="{ Component, route: viewRoute }"
            ><KeepAlive :max="24"
              ><component
                :is="Component"
                :key="`${viewRoute.path}:${app.generations[viewRoute.path] || 0}`" /></KeepAlive
          ></router-view>
        </div>
      </main>
    </div>
    <footer class="status-bar">
      <span :class="['connection-state', { reconnecting: app.connection !== 'connected' }]"
        ><span class="online-dot"></span
        >{{ app.connection === 'connected' ? '服务已连接' : '消息服务连接中' }}</span
      ><span class="status-split">|</span
      ><span>{{ app.user && roleLabels[app.user.role] }} · 当前角色授权范围</span
      ><span class="status-spacer"></span><span>{{ '在线服务' }} · V0.0.1</span
      ><span class="status-split">|</span><span>Mass</span>
    </footer>
  </div>
</template>
