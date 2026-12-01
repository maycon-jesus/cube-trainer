<template>
    <ExpressiveUiPage>
        <ExpressiveUiHero :title="t('title')" :subtitle="t('subtitle')" shape="cookie12" :size="104"
            :icon="p2p.connected.value ? 'mdi-access-point' : 'mdi-sync'" :spin="syncing" :morph="syncing"
            back="/settings" :back-label="t('back')" />

        <Transition name="m3-pop">
            <LazySettingsDataSyncRoomErrorAlert v-if="p2p.error.value" class="mb-3" :error="p2p.error.value"
                @close="p2p.error.value = undefined" />
        </Transition>

        <Transition name="m3-swap" mode="out-in">
            <!-- Not connected: start a room or join one -->
            <SettingsDataSyncConnectJoin v-if="!p2p.connected.value" key="connect" @create="run(() => p2p.createRoom())"
                @join="run(() => p2p.joinRoom($event))" />

            <!-- Connected: room info and devices -->
            <LazySettingsDataSyncRoomCard v-else key="room" :is-host="p2p.isHost.value" :code="p2p.roomId.value"
                :peers="peerList" :syncing="syncing" :progress="visibleProgress" :phase="phase"
                @leave="p2p.disconnect()" @sync="startSync" />
        </Transition>
    </ExpressiveUiPage>
</template>

<script lang="ts" setup>
import type { RequestAction } from 'trystero';
import { P2P, P2PError } from '~/lib/p2p/p2p';
import { DATABASE_NAMES, isDatabaseName, type DatabaseName } from '~/stores/migration';
import type { JournalExportEntry } from '~~/lib/db/indexedDatabase';

const { t } = useI18n()

const p2p = new P2P('sync')
const syncing = ref(false)
const migration = useMigrationStore()

/** started: false while no peer has announced a total for this database yet. */
type SyncProgress = { name: DatabaseName, done: number, total: number, started: boolean }
/** collect: host pulls from every peer. distribute: host pushes its final state to every peer. */
type SyncPhase = 'collect' | 'distribute'

type Progress = { done: number, total: number }
/** Key: `${peerId}:${databaseName}` */
const progress = ref<Record<string, Progress>>({})
const phase = ref<SyncPhase | null>(null)

type WritePayload = { databaseName: string, rows: JournalExportEntry[], sent: number, total: number }

const WRITE_TIMEOUT_MS = 60_000

let requestDatabaseUpload: RequestAction<{ databaseName: string }, number> | undefined = undefined
let writeDatabaseData: RequestAction<WritePayload, number> | undefined = undefined
type PhasePayload = { phase: SyncPhase | null, totals?: Partial<Record<DatabaseName, number>> }
let announceSyncPhase: RequestAction<PhasePayload, boolean> | undefined = undefined

p2p.onJoin(() => {
    const upload = p2p.makeRequestAction<{ databaseName: string }, number>('upload-database')
    const write = p2p.makeRequestAction<WritePayload, number>('write-database-data')
    requestDatabaseUpload = upload
    writeDatabaseData = write

    const syncPhase = p2p.makeRequestAction<PhasePayload, boolean>('sync-phase')
    announceSyncPhase = syncPhase

    // Guests: follow the phase the host is in, so they can show their own progress
    syncPhase.onRequest((data, ctx) => {
        if (data.phase !== null && data.phase !== phase.value) progress.value = {}
        // Distribute: the host sends its totals up front, so databases with nothing
        if (data.totals) {
            for (const [name, total] of Object.entries(data.totals)) {
                if (!isDatabaseName(name) || total === undefined) continue
                progress.value[`${ctx.peerId}:${name}`] ??= { done: 0, total }
            }
        }
        // Sync finished: refresh the in-memory stores with the merged data
        if (data.phase === null && phase.value !== null) migration.load().catch(console.error)
        phase.value = data.phase
        syncing.value = data.phase !== null
        return true
    })

    // Sender: answer with the total right away and export in the background
    upload.onRequest(async (data, ctx) => {
        if (!isDatabaseName(data.databaseName)) return 0
        const databaseName = data.databaseName
        const total = await migration.countJournal(databaseName)

        // Sender side progress: how much of this database the host already confirmed
        const key = `${ctx.peerId}:${databaseName}`
        progress.value[key] = { done: 0, total }

        let sent = 0
        void migration.exportJournalEach(databaseName, async (rows) => {
            sent += rows.length
            await write.request(
                { databaseName, rows, sent, total },
                { target: ctx.peerId, timeoutMs: WRITE_TIMEOUT_MS },
            )
            progress.value[key] = { done: sent, total }
        }).catch(console.error)

        return total
    })

    // Receiver: the host in the collect phase, the peers in the distribute phase
    write.onRequest(async (data, ctx) => {
        if (!isDatabaseName(data.databaseName)) return 0
        await migration.importJournal(data.databaseName, data.rows)
        progress.value[`${ctx.peerId}:${data.databaseName}`] = { done: data.sent, total: data.total }
        return data.rows.length
    })
})

/** Phase 1: ask every peer to upload its journal and wait until all of it arrived. */
async function collect(targets: string[]) {
    if (!requestDatabaseUpload) return
    phase.value = 'collect'
    progress.value = {}

    for (const databaseName of DATABASE_NAMES) {
        const results = await requestDatabaseUpload.requestMany({ databaseName }, { targets })
        for (const r of results) {
            if (r.status !== 'fulfilled') continue
            // A batch may arrive before this response; don't overwrite it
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
                    progress.value[`${r.peerId}:${databaseName}`] = { done: sent, total }
                }
            }
        })
    }
}

/** Resolves once every connected peer has sent everything it announced. */
function waitUntilComplete() {
    return new Promise<void>((resolve) => {
        let stop: (() => void) | undefined
        let done = false
        const check = (list: SyncProgress[]) => {
            if (done || !list.every(p => p.done >= p.total)) return
            done = true
            stop?.()
            resolve()
        }
        stop = watch(progressByDatabase, check)
        check(progressByDatabase.value)
        if (done) stop()
    })
}

/** Tells every guest which phase starts, and waits for them to acknowledge it. */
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
    } catch (e) {
        console.error(e)
    } finally {
        syncing.value = false
        phase.value = null
        announcePhase(targets, null).catch(console.error)
        // Refresh the in-memory stores with the merged data
        migration.load().catch(console.error)
    }
}

/** Progress per database, summed over the peers that are still connected. */
const progressByDatabase = computed<SyncProgress[]>(() => {
    const grouped = Object.fromEntries(
        DATABASE_NAMES.map(name => [name, { name, done: 0, total: 0, started: false }]),
    ) as Record<DatabaseName, SyncProgress>

    for (const [key, p] of Object.entries(progress.value)) {
        const sep = key.lastIndexOf(':')
        const peerId = key.slice(0, sep)
        const name = key.slice(sep + 1)
        if (!isDatabaseName(name) || !(peerId in p2p.peers.value)) continue
        grouped[name].done += Math.min(p.done, p.total)
        grouped[name].total += p.total
        grouped[name].started = true
    }
    return Object.values(grouped)
})

const visibleProgress = computed(() => Object.keys(progress.value).length ? progressByDatabase.value : [])

const peerList = computed(() => Object.values(p2p.peers.value).map(p => ({ id: p.id, ping: p.ping })))

// Opened from the QR code / join link: join straight away and drop the hash.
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
