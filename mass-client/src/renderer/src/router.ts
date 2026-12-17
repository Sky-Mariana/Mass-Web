import { createRouter, createWebHashHistory } from 'vue-router'
import { useApp } from './stores/app'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: () => import('./views/LoginView.vue'), meta: { title: '登录' } },
    {
      path: '/',
      component: () => import('./components/AppLayout.vue'),
      children: [
        { path: '', redirect: '/dashboard' },
        {
          path: 'dashboard',
          component: () => import('./views/DashboardView.vue'),
          meta: { title: '工作台' }
        },
        {
          path: 'requirements',
          component: () => import('./views/RequirementList.vue'),
          meta: { title: '我的需求' }
        },
        {
          path: 'requirements/new',
          component: () => import('./views/RequirementForm.vue'),
          meta: { title: '新建需求', role: 'PRODUCT_MANAGER' }
        },
        {
          path: 'requirements/:id/edit',
          component: () => import('./views/RequirementForm.vue'),
          meta: { title: '修改并重新提需', role: 'PRODUCT_MANAGER' }
        },
        {
          path: 'requirements/:id',
          component: () => import('./views/RequirementDetail.vue'),
          meta: { title: '需求详情' }
        },
        {
          path: 'approvals',
          component: () => import('./views/RequirementList.vue'),
          meta: { title: '待我审批', role: 'PRODUCT_LEADER' }
        },
        {
          path: 'reviews',
          component: () => import('./views/RequirementList.vue'),
          meta: { title: '待评审需求' }
        },
        {
          path: 'messages',
          component: () => import('./views/MessagesView.vue'),
          meta: { title: '消息中心' }
        },
        {
          path: 'settings',
          component: () => import('./views/SettingsView.vue'),
          meta: { title: '系统设置' }
        },
        {
          path: 'unavailable/:module',
          component: () => import('./views/StateView.vue'),
          meta: { title: '暂未开放' }
        },
        {
          path: 'forbidden',
          component: () => import('./views/StateView.vue'),
          meta: { title: '无权限访问' }
        },
        {
          path: ':pathMatch(.*)*',
          component: () => import('./views/StateView.vue'),
          meta: { title: '页面不存在' }
        }
      ]
    }
  ]
})
router.beforeEach((to) => {
  const app = useApp()
  if (!app.user && to.path !== '/login') return { path: '/login', query: { redirect: to.fullPath } }
  if (app.user && to.path === '/login') return '/dashboard'
  if (
    to.meta.role &&
    to.meta.role !== app.user?.role &&
    !app.user?.roles?.some((role) => role === to.meta.role)
  )
    return '/forbidden'
})
router.afterEach((to) => {
  if (to.path !== '/login')
    useApp().openTab({ path: to.path, title: String(to.meta.title || 'Mass') })
  document.title = `${to.meta.title || 'Mass'} · Mass`
})
