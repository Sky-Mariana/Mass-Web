<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Code2,
  FlaskConical,
  ClipboardCheck,
  Rocket,
  ShieldAlert,
  SearchX
} from 'lucide-vue-next'
const route = useRoute()
const router = useRouter()
const unavailable = computed(() => route.path.startsWith('/unavailable/'))
const forbidden = computed(() => route.path === '/forbidden')
const modules: Record<string, { name: string; icon: unknown }> = {
  development: { name: '研发管理', icon: Code2 },
  testing: { name: '测试管理', icon: FlaskConical },
  acceptance: { name: '验收管理', icon: ClipboardCheck },
  release: { name: '上线管理', icon: Rocket }
}
const module = computed(
  () => modules[String(route.params.module)] || { name: '此功能', icon: Code2 }
)
</script>
<template>
  <div class="page state-page">
    <div class="state-illustration">
      <component
        :is="unavailable ? module.icon : forbidden ? ShieldAlert : SearchX"
        :size="48"
        :stroke-width="1.1"
      /><span v-if="unavailable" class="subtle-tag">COMING SOON</span>
    </div>
    <h1>
      {{
        unavailable
          ? `${module.name}，正在准备中`
          : forbidden
            ? '当前账号暂无访问权限'
            : '没有找到这个页面'
      }}
    </h1>
    <p>
      {{
        unavailable
          ? '本期聚焦需求提报、审批与评审。更多协作能力将在后续版本开放。'
          : forbidden
            ? '你可以返回工作台，查看当前角色有权访问的内容。'
            : '页面可能已移动，或链接地址有误。'
      }}
    </p>
    <el-button type="primary" @click="router.push('/dashboard')"
      ><ArrowLeft :size="14" />返回工作台</el-button
    >
  </div>
</template>
