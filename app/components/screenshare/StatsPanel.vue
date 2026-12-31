<template>
    <section :aria-label="t('title')"
        class="flex max-h-full w-72 max-w-full flex-col gap-3 overflow-y-auto rounded-lg bg-black/80 p-3 text-xs text-white backdrop-blur">
        <div class="flex items-center gap-2">
            <h2 class="text-sm font-bold">{{ t('title') }}</h2>
            <UButton icon="i-mdi-close" color="neutral" variant="link" size="xs" class="ms-auto text-white"
                :aria-label="t('close')" @click="emit('close')" />
        </div>

        <p v-if="!stats.length" class="opacity-70">{{ sending ? t('noViewers') : t('measuring') }}</p>
        <div v-else-if="stats.length > 1" class="flex justify-between gap-4 font-semibold">
            <span>{{ t('totalUpload') }}</span>
            <span class="tabular-nums">{{ bitrate(totalBitrate) }}</span>
        </div>

        <div v-for="peer in stats" :key="peer.peerId" class="not-first:border-t not-first:border-white/15 not-first:pt-3">
            <h3 v-if="sending" class="mb-1 font-semibold">{{ t('viewer', { id: peer.peerId.slice(0, 6) }) }}</h3>
            <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <template v-for="row in rowsOf(peer)" :key="row.key">
                    <dt class="opacity-70">{{ t(`rows.${row.key}`) }}</dt>
                    <dd class="text-end font-mono tabular-nums" :class="{ 'text-amber-400': row.warn }">{{ row.value }}</dd>
                </template>
            </dl>
        </div>
    </section>
</template>

<script lang="ts" setup>
import { StreamStatsSampler, type StreamStats, type VideoLink } from '~/lib/p2p/streamStats'

const SAMPLE_INTERVAL_MS = 1000

const props = defineProps<{
    /** Read on every sample, so it follows participants coming and going. */
    getLinks: () => VideoLink[]
    /** This device is the one presenting. */
    sending: boolean
}>()

const emit = defineEmits<{ close: [] }>()

const { t, locale } = useI18n()

const stats = shallowRef<StreamStats[]>([])
const sampler = new StreamStatsSampler()
let timer: ReturnType<typeof setTimeout> | undefined
let active = true

async function sample() {
    try {
        const result = await sampler.sample(props.getLinks())
        if (active) stats.value = result
    } catch (e) {
        // A connection may close halfway through
        console.error(e)
    }
    if (active) timer = setTimeout(sample, SAMPLE_INTERVAL_MS)
}

onMounted(sample)
onBeforeUnmount(() => {
    active = false
    clearTimeout(timer)
})

const totalBitrate = computed(() => stats.value.reduce((sum, s) => sum + (s.bitrate ?? 0), 0))

const EMPTY = '—'

function format(value: number | undefined, digits = 0, unit = '') {
    if (value === undefined) return EMPTY
    return new Intl.NumberFormat(locale.value, { maximumFractionDigits: digits }).format(value) + unit
}

function bitrate(value: number | undefined) {
    if (value === undefined) return EMPTY
    return value >= 1_000_000 ? format(value / 1_000_000, 1, ' Mbps') : format(value / 1000, 0, ' kbps')
}

type Row = { key: string, value: string, warn?: boolean }

function rowsOf(s: StreamStats): Row[] {
    const limited = s.limitation !== undefined && s.limitation !== 'none'
    return [
        { key: 'ping', value: format(s.ping, 0, ' ms'), warn: (s.ping ?? 0) >= 300 },
        { key: 'bitrate', value: bitrate(s.bitrate) },
        ...(props.sending ? [{ key: 'availableBitrate', value: bitrate(s.availableBitrate) }] : []),
        { key: 'resolution', value: s.width && s.height ? `${s.width}×${s.height}` : EMPTY },
        { key: 'fps', value: format(s.fps) },
        { key: 'codec', value: s.codec ?? EMPTY },
        { key: 'packetLoss', value: format(s.packetLoss === undefined ? undefined : s.packetLoss * 100, 1, '%'), warn: (s.packetLoss ?? 0) >= 0.02 },
        ...(props.sending
            ? [{ key: 'limitation', value: s.limitation ? t(`limitation.${s.limitation}`) : EMPTY, warn: limited }]
            : [
                { key: 'jitter', value: format(s.jitter, 1, ' ms') },
                { key: 'buffer', value: format(s.buffer, 0, ' ms') },
                { key: 'droppedFrames', value: format(s.droppedFrames) },
            ]),
        { key: 'route', value: s.route ? t(`route.${s.route}`) : EMPTY },
    ]
}
</script>

<i18n src="./StatsPanel.i18n.json"></i18n>
