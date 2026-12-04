<template>
    <div class="flex flex-col gap-4">
        <!-- Room: QR code for the host, room code for guests -->
        <UCard variant="soft" :class="isHost ? 'bg-primary/10' : 'bg-secondary/10'" :ui="{ body: 'flex flex-col gap-5 sm:p-7' }">
            <div class="flex flex-wrap items-center gap-2">
                <UBadge :label="isHost ? t('room.host') : t('room.client')"
                    :icon="isHost ? 'i-mdi-crown-outline' : 'i-mdi-cellphone-link'" color="neutral" variant="outline"
                    size="lg" class="rounded-full" />
                <span class="text-xs font-bold tracking-widest text-muted uppercase">{{ t('room.title') }}</span>
                <UBadge :label="badgeLabel" :color="badgeColor"
                    variant="subtle" size="lg" class="ms-auto rounded-full" role="status">
                    <template #leading>
                        <span class="size-2 animate-pulse rounded-full bg-current" />
                    </template>
                </UBadge>
            </div>

            <div v-if="isHost" class="flex flex-col items-center gap-7 text-center sm:flex-row sm:text-start">
                <div class="shrink-0 -rotate-3 rounded-3xl bg-white p-3.5 leading-none shadow-xl transition hover:rotate-0 hover:scale-105">
                    <img v-if="qrDataUrl" :src="qrDataUrl" :alt="t('room.qrAlt')" width="176" height="176" class="rounded-xl">
                    <USkeleton v-else class="size-44" />
                </div>
                <div class="min-w-0 flex-1">
                    <h2 class="mb-1.5 text-2xl font-extrabold text-highlighted">{{ t('room.scanTitle') }}</h2>
                    <p class="mb-4 text-toned">{{ t('room.scanSubtitle') }}</p>
                    <div class="text-xs font-bold tracking-widest text-muted uppercase">{{ t('room.code') }}</div>
                    <code class="block font-mono text-lg font-bold break-all">{{ code }}</code>
                    <UFieldGroup class="mt-4">
                        <UButton :label="t('room.copy')" :icon="copied === 'code' ? 'i-mdi-check' : 'i-mdi-content-copy'"
                            @click="copy('code', code)" />
                        <UButton :label="t('room.copyLink')" :icon="copied === 'link' ? 'i-mdi-check' : 'i-mdi-link-variant'"
                            @click="copy('link', joinUrl)" />
                    </UFieldGroup>
                </div>
            </div>

            <div v-else class="flex items-center gap-4">
                <UIcon name="i-mdi-link-variant" class="size-10 shrink-0 text-secondary" />
                <div class="min-w-0">
                    <div class="text-xs font-bold tracking-widest text-muted uppercase">{{ t('room.code') }}</div>
                    <code class="block font-mono text-lg font-bold break-all">{{ code }}</code>
                </div>
            </div>
        </UCard>

        <!-- Devices -->
        <UCard variant="subtle">
            <template #header>
                <div class="flex items-center justify-between">
                    <h3 class="text-xl font-extrabold text-highlighted">{{ t('room.devices') }}</h3>
                    <UBadge :label="String(peers.length)" class="rounded-full tabular-nums" />
                </div>
            </template>

            <UEmpty v-if="peers.length === 0" :title="isHost ? t('room.waitingClients') : t('room.waitingHost')"
                loading variant="naked" />

            <ul v-else class="flex flex-col divide-y divide-default">
                <li v-for="peer in peers" :key="peer.id" class="flex items-center gap-3 py-2.5">
                    <UAvatar icon="i-mdi-devices" class="bg-primary/10 text-primary" />
                    <span class="flex-1 truncate font-semibold">{{ t('room.device', { id: peer.id.slice(0, 8) }) }}</span>
                    <UTooltip :text="t('ping.label')">
                        <UBadge :label="pingText(peer.ping)" :icon="pingIcon(peer.ping)" :color="pingColor(peer.ping)"
                            variant="subtle" class="rounded-full font-semibold tabular-nums" />
                    </UTooltip>
                </li>
            </ul>
        </UCard>

        <!-- Progress, then the summary once the sync completed -->
        <Transition mode="out-in" enter-active-class="transition duration-300 ease-out" leave-active-class="transition duration-200 ease-in"
            enter-from-class="scale-95 opacity-0" leave-to-class="scale-95 opacity-0">
            <UCard v-if="summary && !phase" key="summary" variant="subtle" :ui="{ body: 'flex flex-col gap-6 sm:p-7' }"
                role="status">
                <div class="flex items-center gap-4">
                    <div class="flex size-14 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                        <UIcon name="i-mdi-check-decagram" class="size-8" />
                    </div>
                    <div class="min-w-0">
                        <h3 class="text-xl font-extrabold text-highlighted">{{ t('sync.summary.title') }}</h3>
                        <p class="text-toned">{{ t('sync.summary.subtitle') }}</p>
                    </div>
                </div>

                <dl class="grid grid-cols-3 gap-3">
                    <div v-for="stat in summaryStats" :key="stat.key" class="rounded-xl bg-elevated/60 p-4">
                        <dt class="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted uppercase">
                            <UIcon :name="stat.icon" class="size-4 shrink-0" />
                            <span class="truncate">{{ t(`sync.summary.${stat.key}`) }}</span>
                        </dt>
                        <dd class="mt-1 text-3xl font-black tracking-tight text-highlighted tabular-nums">
                            {{ stat.value }}
                        </dd>
                    </div>
                </dl>
            </UCard>

            <UCard v-else-if="progress.length" key="progress" variant="subtle" :ui="{ body: 'flex flex-col gap-5' }">
                <div class="flex items-end gap-4">
                    <div class="flex-1">
                        <div class="flex gap-1.5" aria-hidden="true">
                            <span v-for="n in 3" :key="n" class="h-2 rounded-full transition-all duration-500" :class="[
                                n === step && !finished ? 'w-18' : 'w-8',
                                finished ? (interrupted ? 'bg-warning' : 'bg-success') : n <= step ? 'bg-primary' : 'bg-primary/25',
                            ]" />
                        </div>
                        <h3 class="mt-3 text-xl font-extrabold text-highlighted">
                            {{ title }}
                        </h3>
                    </div>
                    <UIcon v-if="phase === 'finalize'" name="i-mdi-cog-sync" class="size-12 animate-spin text-primary" />
                    <div v-else class="text-5xl font-black tracking-tighter tabular-nums" :class="finished && interrupted
                        ? 'text-warning'
                        : overall >= 100 ? 'text-success' : 'text-primary'">
                        {{ overall }}<span class="ms-0.5 text-2xl">%</span>
                    </div>
                </div>

                <Transition enter-active-class="transition duration-300 ease-out" leave-active-class="transition duration-200 ease-in"
                    enter-from-class="scale-95 opacity-0" leave-to-class="scale-95 opacity-0">
                    <UAlert v-if="interrupted" color="warning" variant="subtle" icon="i-mdi-link-variant-off" role="status"
                        :title="isHost ? t('sync.dropped.host.title', droppedDevices) : t('sync.dropped.guest.title')"
                        :description="isHost ? t('sync.dropped.host.text', droppedDevices) : t('sync.dropped.guest.text')" />
                </Transition>

                <div v-for="db in progress" :key="db.name">
                    <div class="mb-2 flex items-center gap-2.5 text-sm">
                        <span class="font-medium">{{ t(`sync.databases.${db.name}`) }}</span>
                        <UBadge v-if="db.dropped" :label="t('sync.dropped.badge')" icon="i-mdi-link-variant-off"
                            color="warning" variant="subtle" size="sm" class="ms-auto rounded-full" />
                        <span class="text-muted tabular-nums" :class="{ 'ms-auto': !db.dropped }">
                            {{ db.started ? `${db.done} / ${db.total}` : t('sync.waiting') }}
                        </span>
                    </div>
                    <UProgress :model-value="percent(db)"
                        :color="db.dropped ? 'warning' : percent(db) >= 100 ? 'success' : 'primary'"
                        :aria-label="t(`sync.databases.${db.name}`)" />
                </div>
            </UCard>
        </Transition>

        <!-- Actions -->
        <div class="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center">
            <UButton :label="t('room.leave')" icon="i-mdi-logout" color="error" variant="soft" size="lg"
                :disabled="syncing" @click="emit('leave')" />
            <UButton v-if="isHost" :label="syncing ? t('sync.syncing') : t('sync.start')" icon="i-mdi-sync" size="xl"
                class="sm:ms-auto" :ui="{ leadingIcon: syncing ? 'animate-spin' : '' }"
                :disabled="syncing || peers.length === 0" @click="emit('sync')" />
        </div>
    </div>
</template>

<script lang="ts" setup>
import QRCode from 'qrcode'
import type { P2PStatus } from '~/lib/p2p/p2p'

type SyncSummary = { devices: number, entries: number, durationMs: number }
type DbProgress = { name: string, done: number, total: number, started: boolean, dropped?: boolean }

const props = withDefaults(defineProps<{
    status: Exclude<P2PStatus, 'disconnected'>
    isHost: boolean
    code: string
    peers: { id: string, ping: number }[]
    syncing?: boolean
    progress?: DbProgress[]
    phase?: 'collect' | 'distribute' | 'finalize' | null
    droppedDevices?: number
    summary?: SyncSummary | null
}>(), {
    phase: null,
    summary: null,
    droppedDevices: 0,
    syncing: false,
    progress: () => [],
})

const emit = defineEmits<{
    leave: []
    sync: []
}>()

const { t, locale } = useI18n()

const badgeLabel = computed(() => {
    if (props.syncing) return t('sync.syncing')
    return props.status === 'connecting' ? t('room.connecting') : t('room.connected')
})

const badgeColor = computed(() => {
    if (props.syncing) return 'primary'
    return props.status === 'connecting' ? 'warning' : 'success'
})

const copied = ref<'code' | 'link' | null>(null)
const qrDataUrl = ref('')

const joinUrl = computed(() => props.code
    ? `${window.location.origin}${window.location.pathname}#${props.code}`
    : '')

watch(joinUrl, async (url) => {
    qrDataUrl.value = url ? await QRCode.toDataURL(url, { width: 352, margin: 1 }) : ''
}, { immediate: true })

const STEPS = { collect: 1, distribute: 2, finalize: 3 } as const
/** Current step of the three-phase sync; past every step once the sync is over. */
const step = computed(() => props.phase ? STEPS[props.phase] : 4)
const finished = computed(() => !props.phase)
const interrupted = computed(() => props.droppedDevices > 0)

const title = computed(() => {
    if (props.phase) return t(`sync.phase.${props.isHost ? 'host' : 'guest'}.${props.phase}`)
    return interrupted.value ? t('sync.incomplete') : t('sync.progress')
})

const overall = computed(() => {
    const started = props.progress.filter(p => p.started)
    if (!started.length) return 0
    const total = started.reduce((s, p) => s + p.total, 0)
    const done = started.reduce((s, p) => s + Math.min(p.done, p.total), 0)
    return total === 0 ? 100 : Math.min(100, Math.round((done / total) * 100))
})

const summaryStats = computed(() => {
    const s = props.summary
    if (!s) return []
    const fmt = new Intl.NumberFormat(locale.value)
    return [
        { key: 'devices', icon: 'i-mdi-devices', value: fmt.format(s.devices) },
        { key: 'entries', icon: 'i-mdi-database-outline', value: fmt.format(s.entries) },
        { key: 'duration', icon: 'i-mdi-timer-outline', value: formatDuration(s.durationMs) },
    ]
})

function formatDuration(ms: number) {
    const seconds = ms / 1000
    const minutes = seconds >= 60
    return new Intl.NumberFormat(locale.value, {
        style: 'unit',
        unit: minutes ? 'minute' : 'second',
        unitDisplay: 'narrow',
        maximumFractionDigits: (minutes ? seconds / 60 : seconds) < 10 ? 1 : 0,
    }).format(minutes ? seconds / 60 : seconds)
}

function percent(p: DbProgress) {
    if (!p.started) return 0
    return p.total === 0 ? 100 : Math.min(100, Math.round((p.done / p.total) * 100))
}

function pingColor(ping: number) {
    if (ping < 0) return 'error'
    if (ping === 0) return 'neutral'
    if (ping < 100) return 'success'
    if (ping < 300) return 'warning'
    return 'error'
}

function pingIcon(ping: number) {
    if (ping < 0) return 'i-mdi-wifi-off'
    if (ping === 0) return 'i-mdi-wifi-sync'
    if (ping < 100) return 'i-mdi-wifi-strength-4'
    if (ping < 300) return 'i-mdi-wifi-strength-2'
    return 'i-mdi-wifi-strength-1'
}

function pingText(ping: number) {
    if (ping < 0) return t('ping.timeout')
    if (ping === 0) return '…'
    return `${ping} ms`
}

async function copy(kind: 'code' | 'link', text: string) {
    try {
        await navigator.clipboard.writeText(text)
        copied.value = kind
        setTimeout(() => { copied.value = null }, 1500)
    } catch {
        // Clipboard unavailable; the code is still visible on screen.
    }
}
</script>

<i18n src="./RoomCard.i18n.json"></i18n>
