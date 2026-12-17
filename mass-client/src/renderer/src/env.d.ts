import type { MassBridge } from '../../shared/types'
declare global {
  interface Window {
    mass?: MassBridge
  }
}
export {}
