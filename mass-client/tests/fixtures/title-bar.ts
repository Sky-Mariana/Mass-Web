import { createApp, type App } from 'vue'
import WindowTitleBar from '../../src/renderer/src/components/WindowTitleBar.vue'

let mounted: App | undefined
const actions: string[] = []
export function mountTitleBar(platform: string, variant: 'login' | 'workspace') {
  mounted?.unmount()
  document.getElementById('title-bar-fixture')?.remove()
  actions.length = 0
  const host = document.createElement('div')
  host.id = 'title-bar-fixture'
  Object.assign(host.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    right: '0',
    zIndex: '10000',
    background: 'var(--chrome)'
  })
  document.body.append(host)
  mounted = createApp(WindowTitleBar, {
    platform,
    variant,
    onWindowAction: (action: string) => actions.push(action)
  })
  mounted.mount(host)
}
export function windowActions() {
  return [...actions]
}
