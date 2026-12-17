<script setup lang="ts">
import { Minus, Square, X } from 'lucide-vue-next'
import type { MassBridge } from '../../../shared/types'

withDefaults(defineProps<{ platform: string; variant?: 'workspace' | 'login' }>(), {
  variant: 'workspace'
})
defineEmits<{ windowAction: [action: Parameters<MassBridge['window']>[0]] }>()
</script>

<template>
  <header
    class="window-title-bar"
    :class="[
      variant === 'login' ? 'login-title' : 'title-bar',
      {
        mac: platform === 'darwin',
        'with-window-controls': platform !== 'darwin' && platform !== 'browser'
      }
    ]"
    aria-label="窗口标题栏"
  >
    <template v-if="variant === 'login'">
      <div class="brand-mark">M<span></span></div>
      <strong>Mass</strong><span>项目质量平台</span>
    </template>
    <span v-else class="title-app">
      <span class="brand-mini">M</span>Mass<span class="title-divider">/</span>项目质量平台
    </span>
    <div class="drag-region" aria-hidden="true"></div>
    <div v-if="variant === 'login'" class="login-version">V0.0.1</div>
    <span v-if="platform === 'browser' && variant === 'workspace'" class="browser-preview"
      >浏览器预览</span
    >
    <div v-if="platform !== 'darwin' && platform !== 'browser'" class="window-controls">
      <button type="button" aria-label="最小化" @click="$emit('windowAction', 'minimize')">
        <Minus :size="14" />
      </button>
      <button type="button" aria-label="最大化或还原" @click="$emit('windowAction', 'maximize')">
        <Square :size="11" />
      </button>
      <button
        type="button"
        aria-label="关闭窗口"
        class="window-close"
        @click="$emit('windowAction', 'close')"
      >
        <X :size="16" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.window-title-bar,
.drag-region {
  -webkit-app-region: drag;
  app-region: drag;
  -webkit-user-select: none;
  user-select: none;
}
.window-title-bar {
  flex-shrink: 0;
}
.window-title-bar :is(button, a, input, textarea, select, [role='button']),
.window-controls,
.window-controls * {
  -webkit-app-region: no-drag;
  app-region: no-drag;
}
.window-controls {
  height: 40px;
  align-self: flex-start;
  flex-shrink: 0;
}
.login-title.mac {
  padding-left: 98px;
}
.login-title.with-window-controls {
  padding-right: 0;
}
.login-title.with-window-controls .login-version {
  margin-right: 16px;
}
</style>
