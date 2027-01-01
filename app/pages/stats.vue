<template>
    <div class="flex flex-col gap-6">
        <UPageHeader :title="t('title')" :description="t('subtitle')" class="border-none py-0"
            :ui="{ wrapper: 'flex-col items-stretch gap-4 lg:flex-row lg:items-end', links: 'w-full lg:w-72' }">
            <template #links>
                <!-- Session is a scope over the whole page: both tabs, overview and puzzle section. -->
                <SessionSelector v-model="sessionId" show-all-option class="w-full" />
            </template>
        </UPageHeader>

        <UTabs v-model="tab" :items="tabs" :content="false" variant="link" size="lg" class="w-full" />

        <!-- First load of a tab: keep the layout stable with placeholders. -->
        <div v-if="!loadedType || loadedType !== tab" class="flex flex-col gap-4" aria-busy="true">
            <USkeleton class="h-12 w-72 rounded-lg" />
            <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <USkeleton v-for="i in 6" :key="i" class="h-28 rounded-lg" />
            </div>
            <div class="grid gap-4 xl:grid-cols-3">
                <USkeleton class="h-64 rounded-lg" />
                <USkeleton class="h-64 rounded-lg xl:col-span-2" />
            </div>
        </div>

        <UCard v-else-if="!solves.length">
            <UEmpty :icon="tab === 'training' ? 'i-mdi-school-outline' : 'i-mdi-chart-box-outline'" variant="naked"
                class="min-h-72" :title="t(`empty.${tab}.title`)"
                :description="t(sessionId === ALL_SESSIONS ? `empty.${tab}.description` : 'empty.session')"
                :actions="emptyActions" />
        </UCard>

        <div v-else class="flex flex-col gap-6 transition-opacity" :class="{ 'pointer-events-none opacity-60': loading }">
            <!-- Huge histories are analysed from the newest MAX_SOLVES; say so instead of showing partial totals as lifetime ones. -->
            <UAlert v-if="truncated" color="info" variant="subtle" icon="i-mdi-information-outline"
                :title="t('limit.title', { limit: n(MAX_SOLVES) })"
                :description="totalOfTab !== null
                    ? t('limit.description', { total: n(totalOfTab), limit: n(MAX_SOLVES) })
                    : t('limit.descriptionCounting', { limit: n(MAX_SOLVES) })" />

            <StatsSolvesTab v-if="tab === 'solves'" v-model:puzzle="solvesPuzzle" :solves="solves" :total="totalOfTab" />
            <StatsTrainingTab v-else v-model:puzzle="trainingPuzzle" :solves="solves" :total="totalOfTab" />
        </div>

        <DonateCard :solve-count="totalSolveCount" class="mt-2" />
    </div>
</template>

<script setup lang="ts">
import { useSolvesStore, type Solve, type Type } from '~/stores/db/solves'
import SessionSelector from '~/components/session/SessionSelector.vue'

const { t, n } = useI18n({ useScope: 'local' })
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const solvesStore = useSolvesStore()

usePageSeo('stats', { t })

/**
 * Solves analysed per tab. Reading is ~30k records/s from IndexedDB and every
 * card works on this array, so the newest 20k keep the page responsive even
 * with a million solves stored; above that the page says so.
 */
const MAX_SOLVES = 20000

type Tab = 'solves' | 'training'
const TAB_TYPES: Record<Tab, Type> = { solves: 'normal', training: 'training' }

// Tab and puzzle live in the URL, so a view can be shared or restored.
const queryString = (key: string) => (typeof route.query[key] === 'string' ? route.query[key] as string : '')
const tab = ref<Tab>(queryString('tab') === 'training' ? 'training' : 'solves')
const solvesPuzzle = ref(tab.value === 'solves' ? queryString('puzzle') : '')
const trainingPuzzle = ref(tab.value === 'training' ? queryString('puzzle') : '')
const sessionId = ref<string>(ALL_SESSIONS)

const tabs = computed(() => [
    { label: t('tabs.solves'), value: 'solves', icon: 'i-mdi-timer-outline' },
    { label: t('tabs.training'), value: 'training', icon: 'i-mdi-school-outline' },
])

watch([tab, solvesPuzzle, trainingPuzzle], () => {
    const puzzle = tab.value === 'training' ? trainingPuzzle.value : solvesPuzzle.value
    router.replace({
        query: {
            ...route.query,
            tab: tab.value === 'training' ? 'training' : undefined,
            puzzle: puzzle || undefined,
        },
    })
})

const emptyActions = computed(() => {
    if (sessionId.value !== ALL_SESSIONS) {
        return [{
            label: t('empty.allSessions'), icon: 'i-mdi-folder-multiple-outline', color: 'neutral' as const,
            variant: 'outline' as const, onClick: () => { sessionId.value = ALL_SESSIONS },
        }]
    }
    return tab.value === 'training'
        ? [{ label: t('empty.training.action'), icon: 'i-mdi-school-outline', to: localePath('/training') }]
        : [{ label: t('empty.solves.action'), icon: 'i-mdi-timer-outline', to: localePath('/') }]
})

const solves = ref<Solve[]>([])
const loading = ref(true)
/** Which tab the loaded solves belong to; a mismatch means the first load of a tab is pending. */
const loadedType = ref<Tab | null>(null)
/** Every solve of the current tab and session, which may exceed what was loaded. */
const totalOfTab = ref<number | null>(null)
const truncated = computed(() => solves.value.length >= MAX_SOLVES)

let solvesRequest = 0

async function loadSolves() {
    if (!import.meta.client) return
    const request = ++solvesRequest
    const currentTab = tab.value
    loading.value = true
    try {
        const filter = {
            type: TAB_TYPES[currentTab],
            sessionId: sessionId.value === ALL_SESSIONS ? undefined : sessionId.value,
        }
        const result = await solvesStore.getAllWithFilter({ ...filter, page: 1, pageSize: MAX_SOLVES })
        // Ignore stale responses when the tab or session changed meanwhile.
        if (request !== solvesRequest) return
        solves.value = result.sort((a, b) => b.createdAt - a.createdAt)
        loadedType.value = currentTab
        totalOfTab.value = null
        if (result.length >= MAX_SOLVES) {
            // Real total for the notice and the overview, fetched without blocking the render.
            solvesStore.countWithFilter(filter).then((count) => {
                if (request === solvesRequest) totalOfTab.value = count
            })
        } else {
            totalOfTab.value = result.length
        }
    } finally {
        if (request === solvesRequest) loading.value = false
    }
}

// Lifetime total (ignores filters) for the support card.
const totalSolveCount = ref(0)

watch([tab, sessionId], loadSolves)
onMounted(async () => {
    loadSolves()
    totalSolveCount.value = await solvesStore.countWithFilter({})
})
</script>

<i18n src="./stats.i18n.json"></i18n>
