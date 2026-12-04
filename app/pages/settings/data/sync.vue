<template>
    <div class="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <UPageHeader :title="t('title')" :description="t('subtitle')" class="py-0 border-none">
            <template #headline>
                <UButton :label="t('back')" icon="i-mdi-arrow-left" color="neutral" variant="link" class="px-0"
                    :to="localePath('/settings')" />
            </template>
        </UPageHeader>

        <LazySettingsDataSyncRoomErrorAlert v-if="p2p.error.value" :error="p2p.error.value"
            @close="p2p.error.value = undefined" />

        <Transition mode="out-in" enter-active-class="transition duration-300" leave-active-class="transition duration-150"
            enter-from-class="translate-y-4 opacity-0" leave-to-class="opacity-0">
            <!-- Disconnected: start a room or join one -->
            <SettingsDataSyncConnectJoin v-if="p2p.status.value === 'disconnected'" key="connect" @create="run(() => p2p.createRoom())"
                @join="run(() => p2p.joinRoom($event))" />

            <!-- Connecting or connected: room info and devices -->
            <LazySettingsDataSyncRoomCard v-else key="room" :status="p2p.status.value" :is-host="p2p.isHost.value" :code="p2p.roomId.value"
                :peers="peerList" :syncing="syncing" :progress="visibleProgress" :phase="phase"
                :dropped-devices="droppedDevices"
                @leave="p2p.disconnect()" @sync="startSync" />
        </Transition>
    </div>
</template>

<script lang="ts" setup>
import type { RequestAction } from 'trystero';
import { P2P, P2PError } from '~/lib/p2p/p2p';
import { DATABASE_NAMES, isDatabaseName, type DatabaseName } from '~/stores/migration';
import type { JournalExportEntry } from '~~/lib/db/indexedDatabase';

const { t } = useI18n()
const localePath = useLocalePath()

const p2p = new P2P()
const syncing = ref(false)
const migration = useMigrationStore()

type SyncProgress = { name: DatabaseName, done: number, total: number, started: boolean, dropped: boolean }
/** collect: host pulls from peers. distribute: host pushes the merged data back. */
type SyncPhase = 'collect' | 'distribute'

type Progress = { done: number, total: number, dropped?: boolean }
/** Key: `${peerId}:${databaseName}` */
const progress = ref<Record<string, Progress>>({})

function peerIdOf(key: string) {
    return key.slice(0, key.lastIndexOf(':'))
}

/** Keeps the dropped flag. */
function setProgress(key: string, done: number, total: number) {
    const dropped = progress.value[key]?.dropped
    progress.value[key] = dropped ? { done, total, dropped } : { done, total }
}

const phase = ref<SyncPhase | null>(null)

function resetState() {
    progress.value = {}
    phase.value = null
    syncing.value = false
}

type WritePayload = { databaseName: string, rows: JournalExportEntry[], sent: number, total: number }

const WRITE_TIMEOUT_MS = 60_000

let requestDatabaseUpload: RequestAction<{ databaseName: string }, number> | undefined = undefined
let writeDatabaseData: RequestAction<WritePayload, number> | undefined = undefined
type PhasePayload = { phase: SyncPhase | null, totals?: Partial<Record<DatabaseName, number>> }
let announceSyncPhase: RequestAction<PhasePayload, boolean> | undefined = undefined

p2p.onJoin(() => {
    resetState()
    const upload = p2p.makeRequestAction<{ databaseName: string }, number>('upload-database')
    const write = p2p.makeRequestAction<WritePayload, number>('write-database-data')
    requestDatabaseUpload = upload
    writeDatabaseData = write

    const syncPhase = p2p.makeRequestAction<PhasePayload, boolean>('sync-phase')
    announceSyncPhase = syncPhase

    // Guest: follows the host's phase
    syncPhase.onRequest((data, ctx) => {
        if (data.phase !== null && data.phase !== phase.value) progress.value = {}
        if (data.totals) {
            for (const [name, total] of Object.entries(data.totals)) {
                if (!isDatabaseName(name) || total === undefined) continue
                progress.value[`${ctx.peerId}:${name}`] ??= { done: 0, total }
            }
        }
        if (data.phase === null && phase.value !== null) void afterSync()
        phase.value = data.phase
        syncing.value = data.phase !== null
        return true
    })

    // Answers with the total right away and exports in the background
    upload.onRequest(async (data, ctx) => {
        if (!isDatabaseName(data.databaseName)) return 0
        const databaseName = data.databaseName
        const total = await migration.countJournal(databaseName)

        const key = `${ctx.peerId}:${databaseName}`
        progress.value[key] = { done: 0, total }

        let sent = 0
        void migration.exportJournalEach(databaseName, async (rows) => {
            sent += rows.length
            await write.request(
                { databaseName, rows, sent, total },
                { target: ctx.peerId, timeoutMs: WRITE_TIMEOUT_MS },
            )
            setProgress(key, sent, total)
        }).catch(console.error)

        return total
    })

    write.onRequest(async (data, ctx) => {
        if (!isDatabaseName(data.databaseName)) return 0
        await migration.importJournal(data.databaseName, data.rows)
        setProgress(`${ctx.peerId}:${data.databaseName}`, data.sent, data.total)
        return data.rows.length
    })
})

async function collect(targets: string[]) {
    if (!requestDatabaseUpload) return
    phase.value = 'collect'
    progress.value = {}

    for (const databaseName of DATABASE_NAMES) {
        const results = await requestDatabaseUpload.requestMany({ databaseName }, { targets })
        for (const r of results) {
            if (r.status !== 'fulfilled') continue
            // A batch may have arrived first
            progress.value[`${r.peerId}:${databaseName}`] ??= { done: 0, total: r.value }
        }
    }

    await waitUntilComplete()
}

async function countAllJournals() {
    const totals = {} as Record<DatabaseName, number>
    for (const name of DATABASE_NAMES) totals[name] = await migration.countJournal(name)
    return totals
}

async function distribute(targets: string[], totals: Record<DatabaseName, number>) {
    const write = writeDatabaseData
    if (!write) return
    phase.value = 'distribute'
    progress.value = {}

    for (const name of DATABASE_NAMES) {
        for (const peerId of targets) {
            progress.value[`${peerId}:${name}`] = { done: 0, total: totals[name] }
        }
    }

    for (const databaseName of DATABASE_NAMES) {
        const total = totals[databaseName]
        let sent = 0
        await migration.exportJournalEach(databaseName, async (rows) => {
            sent += rows.length
            const results = await write.requestMany(
                { databaseName, rows, sent, total },
                { targets, timeoutMs: WRITE_TIMEOUT_MS },
            )
            for (const r of results) {
                if (r.status === 'fulfilled') {
                    setProgress(`${r.peerId}:${databaseName}`, sent, total)
                }
            }
        })
    }
}

const allSettled = computed(() => Object.values(progress.value).every(p => p.dropped || p.done >= p.total))

function waitUntilComplete() {
    return new Promise<void>((resolve) => {
        let stop: (() => void) | undefined
        let done = false
        const check = (settled: boolean) => {
            if (done || !settled) return
            done = true
            stop?.()
            resolve()
        }
        stop = watch(allSettled, check)
        check(allSettled.value)
        if (done) stop()
    })
}

async function announcePhase(targets: string[], next: SyncPhase | null, totals?: PhasePayload['totals']) {
    await announceSyncPhase?.requestMany({ phase: next, totals }, { targets })
}

async function startSync() {
    if (syncing.value) return
    syncing.value = true
    const targets = p2p.getAllPeersIds()

    try {
        await announcePhase(targets, 'collect')
        await collect(targets)
        const totals = await countAllJournals()
        await announcePhase(targets, 'distribute', totals)
        await distribute(targets, totals)
        await compactJournals()
    } catch (e) {
        console.error(e)
    } finally {
        syncing.value = false
        phase.value = null
        announcePhase(targets, null).catch(console.error)
        migration.load().catch(console.error)
    }
}

/** Removes duplicate journal entries once every batch was sent and received. */
async function compactJournals() {
    try {
        await migration.compactJournals()
    } catch (e) {
        console.error(e)
    }
}

/** Guest: the host ended the sync. */
async function afterSync() {
    await compactJournals()
    await migration.load().catch(console.error)
}

/** Includes peers that left, so the result stays after the sync ends. */
const progressByDatabase = computed<SyncProgress[]>(() => {
    const grouped = Object.fromEntries(
        DATABASE_NAMES.map(name => [name, { name, done: 0, total: 0, started: false, dropped: false }]),
    ) as Record<DatabaseName, SyncProgress>

    for (const [key, p] of Object.entries(progress.value)) {
        const name = key.slice(key.lastIndexOf(':') + 1)
        if (!isDatabaseName(name)) continue
        grouped[name].done += Math.min(p.done, p.total)
        grouped[name].total += p.total
        grouped[name].started = true
        if (p.dropped && p.done < p.total) grouped[name].dropped = true
    }
    return Object.values(grouped)
})

const droppedDevices = computed(() => {
    const ids = new Set<string>()
    for (const [key, p] of Object.entries(progress.value)) {
        if (p.dropped && p.done < p.total) ids.add(peerIdOf(key))
    }
    return ids.size
})

watch(() => p2p.status.value, (status) => {
    if (status === 'disconnected') resetState()
})

// Mid-sync only: marks peers that left so the sync goes on without them
watch(() => Object.keys(p2p.peers.value), (now, before = []) => {
    if (p2p.status.value !== 'connected' || phase.value === null) return
    const left = new Set(before.filter(id => !now.includes(id)))
    if (!left.size) return

    for (const [key, p] of Object.entries(progress.value)) {
        if (left.has(peerIdOf(key))) p.dropped = true
    }

    // Guest: nobody is left to end the sync
    if (!p2p.isHost.value) {
        phase.value = null
        syncing.value = false
        migration.load().catch(console.error)
    }
})

const visibleProgress = computed(() => Object.keys(progress.value).length ? progressByDatabase.value : [])

const peerList = computed(() => Object.values(p2p.peers.value).map(p => ({ id: p.id, ping: p.ping })))

// Join link: join right away and drop the hash
const route = useRoute()
const router = useRouter()

onMounted(() => {
    const code = decodeURIComponent(route.hash.slice(1)).trim()
    if (!code) return
    router.replace({ query: route.query, hash: '' })
    void run(() => p2p.joinRoom(code))
})

onBeforeUnmount(() => {
    p2p.disconnect()
})

async function run(op: () => Promise<void>) {
    try {
        await op()
    } catch (e) {
        console.error(e)
        p2p.error.value = P2PError.from(e)
    }
}
</script>

<i18n src="./sync.i18n.json"></i18n>
