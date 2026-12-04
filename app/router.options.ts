import type { RouterConfig } from '@nuxt/schema'
import type { RouterScrollBehavior } from 'vue-router'

type ScrollResult = Awaited<ReturnType<RouterScrollBehavior>>

const SCROLL_CONTAINER = '#dashboard-panel-main [data-slot="body"]'

// Scroll positions saved per route, restored on browser back/forward.
const savedScroll = new Map<string, number>()

function getContainer() {
  return document.querySelector<HTMLElement>(SCROLL_CONTAINER)
}

export default <RouterConfig>{
  scrollBehavior(to, from, savedPosition) {
    const container = getContainer()
    if (container) savedScroll.set(from.fullPath, container.scrollTop)

    // Only query/hash changed on the same page: leave scroll alone (except anchors).
    const samePage = to.path === from.path

    // Returns the window position for vue-router, or false when the scroll was
    // handled manually (anchor or dashboard container).
    const apply = (): ScrollResult => {
      if (to.hash) {
        const target = document.getElementById(decodeURIComponent(to.hash.slice(1)))
        if (target) {
          target.scrollIntoView()
          return false
        }
      }
      if (samePage) return false

      const el = getContainer()
      if (!el) return savedPosition ?? { top: 0 }

      el.scrollTop = savedPosition ? (savedScroll.get(to.fullPath) ?? 0) : 0
      return false
    }

    if (samePage) return apply()

    // Wait for the new page to render before adjusting the scroll.
    const nuxtApp = useNuxtApp()
    return new Promise((resolve) => {
      nuxtApp.hooks.hookOnce('page:finish', () => {
        requestAnimationFrame(() => resolve(apply()))
      })
    })
  },
}
