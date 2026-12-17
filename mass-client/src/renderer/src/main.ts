import { createApp } from 'vue'
import { createPinia } from 'pinia'
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElDialog,
  ElRadio,
  ElRadioGroup,
  ElDropdown,
  ElDropdownMenu,
  ElDropdownItem,
  ElSwitch,
  ElTooltip,
  ElLoading
} from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@fontsource/noto-sans-sc/chinese-simplified-400.css'
import '@fontsource/noto-sans-sc/chinese-simplified-500.css'
import '@fontsource/noto-sans-sc/latin-400.css'
import '@fontsource/noto-sans-sc/latin-500.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import './styles.scss'
import App from './App.vue'
import { router } from './router'
import { useApp } from './stores/app'
import { onUnauthorized } from './services/client'

const app = createApp(App)
app.use(createPinia()).use(ElLoading)
for (const component of [
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElSelect,
  ElOption,
  ElDatePicker,
  ElTable,
  ElTableColumn,
  ElPagination,
  ElDialog,
  ElRadio,
  ElRadioGroup,
  ElDropdown,
  ElDropdownMenu,
  ElDropdownItem,
  ElSwitch,
  ElTooltip
])
  app.component(component.name!, component)
const state = useApp()
onUnauthorized(() => {
  if (!state.user) return
  state.reset()
  void router.replace({ path: '/login', query: { expired: '1' } })
})
void state.init().then(() => {
  app.use(router)
  app.mount('#app')
})
