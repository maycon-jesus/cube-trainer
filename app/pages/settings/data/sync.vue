<template>
    <v-container class="sync-page py-6 py-md-10" :class="{ 'is-syncing': syncing }">
        <header class="sync-hero">
            <v-btn icon="mdi-arrow-left" variant="tonal" class="m3-icon-btn mb-6" to="/settings"
                :aria-label="t('back')" />
            <div class="d-flex flex-column flex-sm-row align-start align-sm-center ga-5">
                <ExpressiveUiShape shape="cookie12" :size="104" color="primary" variant="filled" :spin="syncing"
                    :morph="syncing" class="hero-shape">
                    <v-icon :icon="p2p.connected.value ? 'mdi-access-point' : 'mdi-sync'" size="46" />
                </ExpressiveUiShape>
                <div class="flex-grow-1">
                    <h1 class="hero-title">{{ t('title') }}</h1>
                    <p class="hero-subtitle">{{ t('subtitle') }}</p>
                </div>
            </div>
        </header>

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
    </v-container>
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

<style>
/* Material 3 Expressive tokens, derived from the Vuetify theme so every app theme works */
.sync-page {
    --m3-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
    --m3-emphasized: cubic-bezier(0.2, 0, 0, 1);
    --m3-primary-container: color-mix(in srgb, rgb(var(--v-theme-primary)) 20%, rgb(var(--v-theme-surface)));
    --m3-on-primary-container: color-mix(in srgb, rgb(var(--v-theme-primary)) 45%, rgb(var(--v-theme-on-surface)));
    --m3-secondary-container: color-mix(in srgb, rgb(var(--v-theme-secondary)) 20%, rgb(var(--v-theme-surface)));
    --m3-on-secondary-container: color-mix(in srgb, rgb(var(--v-theme-secondary)) 45%, rgb(var(--v-theme-on-surface)));
    --m3-surface-container: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 5%, rgb(var(--v-theme-surface)));
    --m3-surface-container-high: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 9%, rgb(var(--v-theme-surface)));
    max-width: 920px;
}

/* Buttons whose shape morphs on press */
.sync-page .m3-btn {
    --m3-btn-r: 18px;
    border-radius: var(--m3-btn-r) !important;
    text-transform: none;
    letter-spacing: 0;
    font-weight: 700;
    transition: border-radius 0.45s var(--m3-spring), background-color 0.2s, box-shadow 0.2s;
}

.sync-page .m3-btn:active:not(.v-btn--disabled) {
    border-radius: 12px !important;
}

.sync-page .m3-btn--lg {
    --v-btn-height: 52px;
    --m3-btn-r: 26px;
    padding-inline: 24px;
    font-size: 1rem;
}

.sync-page .m3-btn--xl {
    --v-btn-height: 64px;
    --m3-btn-r: 32px;
    padding-inline: 32px;
    font-size: 1.0625rem;
}

.sync-page .m3-icon-btn {
    border-radius: 50%;
    transition: border-radius 0.45s var(--m3-spring);
}

.sync-page .m3-icon-btn:hover,
.sync-page .m3-icon-btn:active {
    border-radius: 14px;
}

/* Hero */
.sync-hero {
    margin-bottom: 32px;
}

.sync-hero .hero-shape {
    transition: transform 0.6s var(--m3-spring);
}

.sync-hero:hover .hero-shape {
    --shape-rotate: 30deg;
}

.hero-title {
    font-size: clamp(2.25rem, 6vw, 3.5rem);
    line-height: 1.05;
    font-weight: 900;
    letter-spacing: -0.035em;
}

.hero-subtitle {
    margin-top: 8px;
    font-size: 1.0625rem;
    line-height: 1.5;
    color: rgba(var(--v-theme-on-surface), 0.72);
    max-width: 52ch;
}

/* Transitions */
.m3-swap-enter-active {
    transition: opacity 0.3s var(--m3-emphasized), transform 0.6s var(--m3-spring);
}

.m3-swap-leave-active {
    transition: opacity 0.15s, transform 0.2s var(--m3-emphasized);
}

.m3-swap-enter-from {
    opacity: 0;
    transform: translateY(24px) scale(0.97);
}

.m3-swap-leave-to {
    opacity: 0;
    transform: scale(0.98);
}

.m3-pop-enter-active {
    transition: opacity 0.25s, transform 0.5s var(--m3-spring);
}

.m3-pop-leave-active {
    transition: opacity 0.2s, transform 0.2s;
}

.m3-pop-enter-from,
.m3-pop-leave-to {
    opacity: 0;
    transform: scale(0.95);
}

@media (prefers-reduced-motion: reduce) {

    .sync-page *,
    .sync-page *::before,
    .sync-page *::after {
        transition-duration: 0.01ms !important;
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
    }
}
</style>
