<script setup lang="ts">
import { ArrowUpRight, Zap, Clock3 } from 'lucide-vue-next'
import type { Requirement } from '../../../shared/types'
import StatusBadge from './StatusBadge.vue'
import { dateTime } from '../services/client'
defineProps<{ items: Requirement[]; selection?: boolean; loading?: boolean }>()
const emit = defineEmits<{ open: [item: Requirement]; selectionChange: [items: Requirement[]] }>()
const openRow = (row: Requirement) => emit('open', row)
const selectRows = (rows: Requirement[]) => emit('selectionChange', rows)
</script>
<template>
  <el-table
    :data="items"
    v-loading="loading"
    row-key="id"
    class="requirement-table"
    @row-click="openRow"
    @selection-change="selectRows"
  >
    <el-table-column
      v-if="selection"
      type="selection"
      width="44"
      :selectable="(row: Requirement) => row.availableActions.includes('approve')"
    />
    <el-table-column prop="requirementNo" label="编号" width="108"
      ><template #default="{ row }"
        ><span class="muted mono">{{ row.requirementNo }}</span></template
      ></el-table-column
    >
    <el-table-column prop="title" label="需求名称" min-width="260"
      ><template #default="{ row }"
        ><div class="table-title">
          <span>{{ row.title }}</span><span v-if="row.urgeCount" class="tiny-flag urgent"
            ><Zap :size="11" />加急</span
          ><span v-if="row.overdue" class="tiny-flag overdue"><Clock3 :size="11" />超时</span
          ><ArrowUpRight class="row-arrow" :size="14" /></div></template
    ></el-table-column>
    <el-table-column prop="applicantName" label="提需人" width="96"
      ><template #default="{ row }"
        ><span class="secondary">{{ row.applicantName }}</span></template
      ></el-table-column
    >
    <el-table-column prop="status" label="状态" width="142"
      ><template #default="{ row }"
        ><StatusBadge :status="row.status" :round="row.roundNo" plain /></template
    ></el-table-column>
    <el-table-column prop="latestSubmittedAt" label="提交时间" width="146"
      ><template #default="{ row }"
        ><span class="muted mono">{{ dateTime(row.latestSubmittedAt) }}</span></template
      ></el-table-column
    >
    <template #empty><span class="muted">暂无符合条件的需求</span></template>
  </el-table>
</template>
