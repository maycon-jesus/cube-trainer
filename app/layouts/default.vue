<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import logo from '~/assets/logo-color.svg'
import { useConfigStore } from '~/stores/db/config'

const configStore = useConfigStore()
const appTheme = useAppTheme()
const { t } = useI18n({ useScope: 'global' })
// Navigation labels live in this layout's own <i18n> block.
const { t: tNav } = useI18n({ useScope: 'local' })
const localePath = useLocalePath()
const donateModal = useDonateModal()

useHead({ bodyAttrs: { class: 'overflow-hidden' } })

const sidebarKey = ref('ssr')

onMounted(() => {
  sidebarKey.value = 'client'
  useMigrationStore().load()
    .then(() => {
      if (configStore.theme) appTheme.apply(configStore.theme)
    })
    .catch(err => {
      console.error(err)
    })
})

const navItems = computed<NavigationMenuItem[]>(() => [
  { label: tNav('nav.play'), icon: 'i-mdi-timer-outline', to: localePath({ name: 'index' }) },
  { label: tNav('nav.training-algorithms'), icon: 'i-mdi-school', to: localePath({ name: 'training' }) },
  { label: tNav('nav.patterns'), icon: 'i-mdi-view-grid', to: localePath({ name: 'patterns' }) },
  { label: tNav('nav.sessions'), icon: 'i-mdi-folder-multiple', to: localePath({ name: 'sessions' }) },
  { label: tNav('nav.history'), icon: 'i-mdi-history', to: localePath({ name: 'history' }) },
  { label: tNav('nav.stats'), icon: 'i-mdi-chart-bar', to: localePath({ name: 'stats' }) },
  { label: tNav('nav.settings'), icon: 'i-mdi-cog', to: localePath({ name: 'settings' }) },
])

const footerItems = computed<NavigationMenuItem[]>(() => [{
  label: tNav('nav.donate'),
  icon: 'i-mdi-heart',
  ui: {
    link: 'text-primary hover:text-primary hover:before:bg-primary/10',
    linkLeadingIcon: 'text-primary group-hover:text-primary motion-safe:animate-heartbeat',
  },
  onSelect: () => donateModal.show('nav_drawer'),
}])

// --- Screen wake lock -------------------------------------------------------
const wakeLock = ref<WakeLockSentinel | null>(null)
const wakeLockSupported = ref(false)
const wakeLockActive = computed(() => wakeLock.value !== null)

const wakeLockTooltip = computed(() => {
  if (!wakeLockSupported.value) return t('common.wakeLock.unsupported')
  return wakeLockActive.value ? t('common.wakeLock.active') : t('common.wakeLock.inactive')
})

async function requestWakeLock() {
  if (!wakeLockSupported.value || wakeLock.value !== null) return
  try {
    const sentinel = await navigator.wakeLock.request('screen')
    // The browser releases the lock on its own when the tab is hidden.
    sentinel.addEventListener('release', () => {
      if (wakeLock.value === sentinel) wakeLock.value = null
    })
    wakeLock.value = sentinel
  } catch (err: unknown) {
    console.error(err)
  }
}

async function releaseWakeLock() {
  if (wakeLock.value !== null) {
    await wakeLock.value.release()
    wakeLock.value = null
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') requestWakeLock()
}

onBeforeMount(() => {
  wakeLockSupported.value = import.meta.client && 'wakeLock' in navigator
  requestWakeLock()
  if (import.meta.client) document.addEventListener('visibilitychange', onVisibilityChange)
})
onBeforeUnmount(() => {
  if (import.meta.client) document.removeEventListener('visibilitychange', onVisibilityChange)
  releaseWakeLock()
})
</script>

<template>
  <UDashboardGroup unit="rem">
    <AppLoading />
    <DonateModal />

    <UDashboardSidebar :key="sidebarKey" collapsible :ui="{ footer: 'border-t border-default' }">
      <template #header="{ collapsed }">
        <NuxtLink :to="localePath('/')" class="flex items-center gap-2 font-bold text-highlighted">
          <img :src="logo" alt="logo" width="28" height="28" class="size-7 shrink-0">
          <span v-if="!collapsed" class="truncate">{{ t('app.title') }}</span>
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu :items="navItems" :collapsed="collapsed" orientation="vertical" tooltip />
      </template>

      <template #footer="{ collapsed }">
        <UNavigationMenu :items="footerItems" :collapsed="collapsed" orientation="vertical" tooltip class="w-full" />
      </template>
    </UDashboardSidebar>

    <UDashboardPanel id="main">
      <template #header>
        <UDashboardNavbar>
          <template #leading>
            <UDashboardSidebarCollapse />
          </template>

          <template #right>
            <!-- Pages teleport their own actions here (e.g. the timer's layout editor). -->
            <div id="navbar-actions" class="contents" />
            <UTooltip :text="tNav('nav.donate')">
              <UButton icon="i-mdi-heart" color="primary" variant="ghost" size="sm" :aria-label="tNav('nav.donate')"
                :ui="{ leadingIcon: 'motion-safe:animate-heartbeat' }" @click="donateModal.show('navbar')" />
            </UTooltip>
            <UTooltip :text="wakeLockTooltip">
              <UIcon :name="wakeLockActive ? 'i-mdi-lightbulb-on' : 'i-mdi-lightbulb-off-outline'" class="size-6"
                :class="wakeLockActive ? 'text-primary' : 'text-dimmed'" />
            </UTooltip>
          </template>
        </UDashboardNavbar>
      </template>

      <template #body>
        <div class="flex-1">
          <slot />
        </div>
        <LayoutsFooter />
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>

<i18n src="./default.i18n.json"></i18n>
