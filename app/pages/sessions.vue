<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { useConfigStore } from '~/stores/db/config'
import { useSessionsStore, type Session } from '~/stores/db/sessions'
import { useSolvesStore, type Solve } from '~/stores/db/solves'

const { t, locale } = useI18n()
const localePath = useLocalePath()
const sessionsStore = useSessionsStore()
const solvesStore = useSolvesStore()
const config = useConfigStore()

usePageSeo('sessions', { t })

type SessionStats = {
  count: number
  mo3: number | null
  ao5: number | null
  ao12: number | null
  lastActive: number
}

const sessions = ref<Session[]>([])
const solvesBySession = ref<Record<string, Solve[]>>({})
const sessionStats = ref<Record<string, SessionStats>>({})
const solvesCount = ref(0)

async function reload() {
  sessions.value = await sessionsStore.getAll()
}

onBeforeMount(async () => {
  await reload()
})

watch(sessions, async () => {
  solvesCount.value = 0
  for (const session of sessions.value) {
    const solves = await solvesStore.getBySessionId(session.id, 12)
    const count = await solvesStore.countBySessionId(session.id)
    solvesBySession.value[session.id!] = solves

    sessionStats.value[session.id!] = {
      count: count,
      mo3: meanOf(solves),
      ao5: averageOf(solves, 5),
      ao12: averageOf(solves, 12),
      lastActive: solves[0]?.createdAt ?? session.createdAt,
    }
    solvesCount.value += count
  }
}, {
  immediate: true,
})

const emptyStats: SessionStats = { count: 0, mo3: null, ao5: null, ao12: null, lastActive: 0 }

function statsFor(session: Session): SessionStats {
  return (session.id !== undefined && sessionStats.value[session.id]) || emptyStats
}

const dateFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }),
)

function formatDate(timestamp: number): string {
  return dateFormatter.value.format(timestamp)
}

function isCurrent(session: Session): boolean {
  return config.sessionId === session.id
}

function setCurrent(session: Session) {
  if (session.id === undefined) return
  config.sessionId = session.id
}

async function openSession(session: Session) {
  setCurrent(session)
  await navigateTo(localePath({ name: 'index' }))
}

// Create / rename dialog
const formDialog = ref(false)
const formMode = ref<'create' | 'rename'>('create')
const formTarget = ref<Session | null>(null)

function openCreate() {
  formMode.value = 'create'
  formTarget.value = null
  formDialog.value = true
}

function openRename(session: Session) {
  formMode.value = 'rename'
  formTarget.value = session
  formDialog.value = true
}

// Delete dialog
const deleteDialog = ref(false)
const deleteTarget = ref<Session | null>(null)

function openDelete(session: Session) {
  deleteTarget.value = session
  deleteDialog.value = true
}

function menuItems(session: Session): DropdownMenuItem[] {
  return [
    { label: t('sessions.setCurrent'), icon: 'i-mdi-check-circle-outline', disabled: isCurrent(session), onSelect: () => setCurrent(session) },
    { label: t('sessions.rename'), icon: 'i-mdi-pencil-outline', onSelect: () => openRename(session) },
    { label: t('sessions.delete'), icon: 'i-mdi-delete-outline', color: 'error', onSelect: () => openDelete(session) },
  ]
}

function sessionStatCells(session: Session) {
  const stats = statsFor(session)
  return [
    { label: t('sessions.solves'), value: stats.count },
    { label: t('statLabels.mo3'), value: formatMs(stats.mo3) },
    { label: t('statLabels.ao5'), value: formatMs(stats.ao5) },
    { label: t('statLabels.ao12'), value: formatMs(stats.ao12) },
  ]
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-6">
    <UPageHeader :title="t('seo.sessions.title')" :description="t('sessions.subtitle')" class="py-0 border-none">
      <template #links>
        <UButton :label="t('sessions.new')" icon="i-mdi-plus" @click="openCreate" />
      </template>
    </UPageHeader>

    <!-- Overview -->
    <div class="grid grid-cols-2 gap-4">
      <UPageCard :title="String(sessions.length)" :description="t('sessions.totalSessions')"
        icon="i-mdi-folder-multiple-outline" variant="soft" orientation="horizontal"
        :ui="{ title: 'text-2xl', leadingIcon: 'text-primary' }" />
      <UPageCard :title="String(solvesCount)" :description="t('sessions.totalSolves')" icon="i-mdi-timer-outline"
        variant="soft" orientation="horizontal" :ui="{ title: 'text-2xl', leadingIcon: 'text-secondary' }" />
    </div>

    <!-- Session cards -->
    <div class="grid gap-4 sm:grid-cols-2">
      <UCard v-for="session in sessions" :key="session.id" :class="{ 'ring-primary': isCurrent(session) }"
        :ui="{ root: 'flex flex-col', body: 'flex-1', footer: 'flex gap-2' }">
        <template #header>
          <div class="flex items-center gap-3">
            <UAvatar icon="i-mdi-cube-outline" :class="isCurrent(session) ? 'bg-primary/15 text-primary' : ''" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="truncate font-semibold text-highlighted">{{ session.name }}</span>
                <UBadge v-if="isCurrent(session)" :label="t('sessions.current')" size="sm" />
              </div>
              <p class="text-sm text-muted">
                {{ t('sessions.lastActive', { date: formatDate(statsFor(session).lastActive) }) }}
              </p>
            </div>
            <UDropdownMenu :items="menuItems(session)">
              <UButton icon="i-mdi-dots-vertical" color="neutral" variant="ghost" size="sm" />
            </UDropdownMenu>
          </div>
        </template>

        <div class="grid grid-cols-4 divide-x divide-default text-center">
          <div v-for="stat in sessionStatCells(session)" :key="stat.label">
            <div class="text-xs text-muted">{{ stat.label }}</div>
            <div class="text-sm font-bold tabular-nums">{{ stat.value }}</div>
          </div>
        </div>

        <template #footer>
          <UButton :label="t('sessions.open')" variant="ghost" @click="openSession(session)" />
          <UButton v-if="!isCurrent(session)" :label="t('sessions.setCurrent')" color="neutral" variant="ghost"
            @click="setCurrent(session)" />
        </template>
      </UCard>
    </div>

    <!-- Create / rename dialog -->
    <SessionCreateRenameDialog v-model="formDialog" :form-mode="formMode" :session="formTarget" @updated="reload()" />

    <!-- Delete confirmation -->
    <SessionDeleteDialog v-model="deleteDialog" :target="deleteTarget" @updated="reload()" />
  </div>
</template>

<i18n src="./sessions.i18n.json"></i18n>
