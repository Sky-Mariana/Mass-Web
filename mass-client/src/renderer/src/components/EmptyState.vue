<script setup lang="ts">
import { Inbox, SearchX, WifiOff, ShieldAlert, AlertTriangle } from 'lucide-vue-next'
withDefaults(
  defineProps<{
    title?: string
    description?: string
    type?: 'empty' | 'search' | 'error' | 'forbidden'
    retry?: boolean
  }>(),
  { title: '暂无数据', description: '新的进展会出现在这里。', type: 'empty' }
)
defineEmits<{ retry: [] }>()
</script>
<template>
  <div class="empty-state">
    <div class="empty-icon">
      <component
        :is="{ empty: Inbox, search: SearchX, error: WifiOff, forbidden: ShieldAlert }[type]"
        :size="30"
        :stroke-width="1.3"
      />
    </div>
    <strong>{{ title }}</strong>
    <p>{{ description }}</p>
    <el-button v-if="retry" @click="$emit('retry')">重新加载</el-button><slot />
  </div>
</template>
