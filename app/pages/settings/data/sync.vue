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
            <!-- Not connected: start a room or join one -->
            <SettingsDataSyncConnectJoin v-if="!p2p.connected.value" key="connect" @create="run(() => p2p.createRoom())"
                @join="run(() => p2p.joinRoom($event))" />

            <!-- Connected: room info and devices -->
            <LazySettingsDataSyncRoomCard v-else key="room" :is-host="p2p.isHost.value" :code="p2p.roomId.value"
                :peers="peerList" :syncing="syncing" :progress="visibleProgress" :phase="phase"
                @leave="p2p.disconnect()" @sync="startSync" />
        </Transition>
    </div>
</template>

<script lang="ts" setup>
import type { RequestAction } from 'trystero';
import { P2P, P2PError } from '~/lib/p2p/p2p';
import { configDb } from '~/stores/db/config';
import { sessionsDb } from '~/stores/db/sessions';
import { solvesDb } from '~/stores/db/solves';
import { trainingPlaylistsDb } from '~/stores/db/trainingPlaylists';
import type { JournalExportEntry } from '~~/lib/db/indexedDatabase';

const { t } = useI18n()
const localePath = useLocalePath()

const p2p = new P2P('sync')
const syncing = ref(false)

const dbs = {
    'config': configDb,
    'sessions': sessionsDb,
    'trainingPlaylists': trainingPlaylistsDb,
    'solves': solvesDb
}

type DatabaseName = keyof typeof dbs

function isDatabaseName(name: string): name is DatabaseName {
    return Object.hasOwn(dbs, name)
}

/** started: false while no peer has announced a total for this database yet. */
type SyncProgress = { name: DatabaseName, done: number, total: number, started: boolean }
/** collect: host pulls from every peer. distribute: host pushes its final state to every peer. */
type SyncPhase = 'collect' | 'distribute'

type Progress = { done: number, total: number }
/** Key: `${peerId}:${databaseName}` */
const progress = ref<Record<string, Progress>>({})
const phase = ref<SyncPhase | null>(null)

type WritePayload = { databaseName: string, rows: JournalExportEntry[], sent: number, total: number }

const BATCH_SIZE = 1000
const WRITE_TIMEOUT_MS = 60_000

let requestDatabaseUpload: RequestAction<{ databaseName: string }, number> | undefined = undefined
let writeDatabaseData: RequestAction<WritePayload, number> | undefined = undefined
let announceSyncPhase: RequestAction<{ phase: SyncPhase | null }, boolean> | undefined = undefined

p2p.onJoin(() => {
    const upload = p2p.makeRequestAction<{ databaseName: string }, number>('upload-database')
    const write = p2p.makeRequestAction<WritePayload, number>('write-database-data')
    requestDatabaseUpload = upload
    writeDatabaseData = write

    const syncPhase = p2p.makeRequestAction<{ phase: SyncPhase | null }, boolean>('sync-phase')
    announceSyncPhase = syncPhase

    // Guests: follow the phase the host is in, so they can show their own progress
    syncPhase.onRequest((data) => {
        if (data.phase !== null && data.phase !== phase.value) progress.value = {}
        phase.value = data.phase
        syncing.value = data.phase !== null
        return true
    })

    // Sender: answer with the total right away and export in the background
    upload.onRequest(async (data, ctx) => {
        if (!isDatabaseName(data.databaseName)) return 0
        const databaseName = data.databaseName
        const db = dbs[databaseName]
        const total = await db.countJournal(null)

        // Sender side progress: how much of this database the host already confirmed
        const key = `${ctx.peerId}:${databaseName}`
        progress.value[key] = { done: 0, total }

        let sent = 0
        void db.exportJournalEach(null, BATCH_SIZE, async (rows) => {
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
        await dbs[data.databaseName].importJournalEach(data.rows)
        progress.value[`${ctx.peerId}:${data.databaseName}`] = { done: data.sent, total: data.total }
        return data.rows.length
    })
})

/** Phase 1: ask every peer to upload its journal and wait until all of it arrived. */
async function collect(targets: string[]) {
    if (!requestDatabaseUpload) return
    phase.value = 'collect'
    progress.value = {}

    for (const databaseName in dbs) {
        const results = await requestDatabaseUpload.requestMany({ databaseName }, { targets })
        for (const r of results) {
            if (r.status !== 'fulfilled') continue
            // A batch may arrive before this response; don't overwrite it
            progress.value[`${r.peerId}:${databaseName}`] ??= { done: 0, total: r.value }
        }
    }

    await waitUntilComplete()
}

async function distribute(targets: string[]) {
    const write = writeDatabaseData
    if (!write) return
    phase.value = 'distribute'
    progress.value = {}

    const totals = {} as Record<DatabaseName, number>
    for (const name of Object.keys(dbs) as DatabaseName[]) {
        totals[name] = await dbs[name].countJournal(null)
        for (const peerId of targets) {
            progress.value[`${peerId}:${name}`] = { done: 0, total: totals[name] }
        }
    }

    for (const databaseName of Object.keys(dbs) as DatabaseName[]) {
        const total = totals[databaseName]
        let sent = 0
        await dbs[databaseName].exportJournalEach(null, BATCH_SIZE, async (rows) => {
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
async function announcePhase(targets: string[], next: SyncPhase | null) {
    await announceSyncPhase?.requestMany({ phase: next }, { targets })
}

async function startSync() {
    if (syncing.value) return
    syncing.value = true
    const targets = p2p.getAllPeersIds()

    try {
        await announcePhase(targets, 'collect')
        await collect(targets)
        await announcePhase(targets, 'distribute')
        await distribute(targets)
    } catch (e) {
        console.error(e)
    } finally {
        syncing.value = false
        phase.value = null
        announcePhase(targets, null).catch(console.error)
    }
}

/** Progress per database, summed over the peers that are still connected. */
const progressByDatabase = computed<SyncProgress[]>(() => {
    const grouped = Object.fromEntries(
        (Object.keys(dbs) as DatabaseName[]).map(name => [name, { name, done: 0, total: 0, started: false }]),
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
