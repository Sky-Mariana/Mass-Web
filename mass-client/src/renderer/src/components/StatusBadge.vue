<script setup lang="ts">
import { statuses, type Status } from '../../../shared/types'
defineProps<{ status: Status; round?: number; plain?: boolean }>()
</script>
<template>
  <span class="status-badge" :class="[status.toLowerCase(), { plain }]"
    ><i></i
    >{{ status === 'PENDING_RE_REVIEW' && round ? `待第 ${round} 次评审` : statuses[status] }}</span
  >
</template>
