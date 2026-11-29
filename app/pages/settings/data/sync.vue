<template>
    <v-container class="py-6 sync-page">
        <div class="d-flex align-center ga-2 mb-6">
            <v-btn icon="mdi-arrow-left" variant="text" to="/settings" :aria-label="t('back')" />
            <div>
                <h1 class="text-h5 font-weight-bold">{{ t('title') }}</h1>
                <div class="text-body-2 text-medium-emphasis">{{ t('subtitle') }}</div>
            </div>
        </div>

        <!-- Not connected: start a room or join one -->
        <CustomCard v-if="!connected" :title="t('setup.title')" icon="mdi-access-point-network">
            <div class="data-row d-flex align-center ga-4 pa-4 rounded-lg">
                <v-avatar color="primary" variant="tonal" rounded="lg" size="44">
                    <v-icon icon="mdi-qrcode" />
                </v-avatar>
                <div class="flex-grow-1">
                    <div class="text-body-1 font-weight-medium">{{ t('setup.hostTitle') }}</div>
                    <div class="text-body-2 text-medium-emphasis">{{ t('setup.hostSubtitle') }}</div>
                </div>
                <v-btn color="primary" variant="elevated" rounded="xl" prepend-icon="mdi-sync" @click="createHost">
                    {{ t('setup.create') }}
                </v-btn>
            </div>

            <div class="d-flex align-center ga-3 my-5">
                <v-divider />
                <span class="text-caption text-medium-emphasis text-uppercase">{{ t('setup.or') }}</span>
                <v-divider />
            </div>

            <div class="text-body-1 font-weight-medium">{{ t('setup.clientTitle') }}</div>
            <div class="text-body-2 text-medium-emphasis mb-3">{{ t('setup.clientSubtitle') }}</div>
            <v-form class="d-flex ga-2 align-start join-form" @submit.prevent="connect(joinCode)">
                <v-text-field v-model="joinCode" :label="t('setup.roomCode')" prepend-inner-icon="mdi-key-outline"
                    variant="outlined" rounded="lg" density="comfortable" autocomplete="off" hide-details />
                <v-btn type="submit" color="primary" variant="tonal" rounded="xl" size="large" prepend-icon="mdi-login"
                    :disabled="!joinCode.trim()">
                    {{ t('setup.join') }}
                </v-btn>
            </v-form>
        </CustomCard>

        <!-- Connected: room info, devices and sync -->
        <template v-else>
            <CustomCard :title="t('room.title')" icon="mdi-access-point">
                <template #title-append>
                    <v-chip :color="isHost ? 'primary' : 'secondary'"
                        :prepend-icon="isHost ? 'mdi-crown-outline' : 'mdi-cellphone-link'" variant="tonal"
                        size="small">
                        {{ isHost ? t('room.host') : t('room.client') }}
                    </v-chip>
                </template>

                <div v-if="isHost"
                    class="room-code d-flex flex-column flex-sm-row align-center ga-4 pa-4 rounded-lg mb-5">
                    <div class="qr-frame rounded-lg pa-2">
                        <img v-if="qrDataUrl" :src="qrDataUrl" :alt="t('room.qrAlt')" width="168" height="168">
                        <v-skeleton-loader v-else type="image" width="168" height="168" />
                    </div>
                    <div class="flex-grow-1 overflow-hidden text-center text-sm-left w-100">
                        <div class="text-body-1 font-weight-medium mb-1">{{ t('room.scanTitle') }}</div>
                        <div class="text-body-2 text-medium-emphasis mb-3">{{ t('room.scanSubtitle') }}</div>
                        <div class="text-caption text-medium-emphasis">{{ t('room.code') }}</div>
                        <div class="d-flex align-center ga-1">
                            <code class="room-code-value text-body-2 font-weight-bold text-truncate flex-grow-1">{{ joinCodeShared
                }}</code>
                            <v-btn :icon="copied === 'code' ? 'mdi-check' : 'mdi-content-copy'"
                                :color="copied === 'code' ? 'success' : undefined" variant="text" size="small"
                                :aria-label="t('room.copy')" @click="copy('code', joinCodeShared)" />
                            <v-btn :icon="copied === 'link' ? 'mdi-check' : 'mdi-link-variant'"
                                :color="copied === 'link' ? 'success' : undefined" variant="text" size="small"
                                :aria-label="t('room.copyLink')" @click="copy('link', joinUrl)" />
                        </div>
                    </div>
                </div>

                <div class="d-flex align-center mb-2">
                    <div class="text-subtitle-2">{{ t('room.devices') }}</div>
                    <v-spacer />
                    <v-chip size="x-small" variant="tonal">{{ peers.length }}</v-chip>
                </div>

                <div v-if="peers.length === 0" class="empty-peers d-flex align-center ga-3 pa-4 rounded-lg">
                    <v-progress-circular indeterminate size="20" width="2" color="primary" />
                    <span class="text-body-2 text-medium-emphasis">
                        {{ isHost ? t('room.waitingClients') : t('room.waitingHost') }}
                    </span>
                </div>

                <div v-else class="d-flex flex-column ga-2">
                    <div v-for="peer in peers" :key="peer.id" class="data-row d-flex align-center ga-3 pa-3 rounded-lg">
                        <v-avatar color="primary" variant="tonal" rounded="lg" size="36">
                            <v-icon icon="mdi-devices" size="20" />
                        </v-avatar>
                        <div class="flex-grow-1 overflow-hidden">
                            <div class="text-body-2 font-weight-medium text-truncate">
                                {{ t('room.device', { id: peer.id.slice(0, 8) }) }}
                            </div>
                        </div>
                        <v-badge dot inline color="success" />
                    </div>
                </div>

                <template #actions>
                    <v-btn variant="text" color="error" rounded="xl" prepend-icon="mdi-logout" :disabled="syncing"
                        @click="leave">
                        {{ t('room.leave') }}
                    </v-btn>
                    <v-spacer />
                    <v-btn v-if="isHost" variant="elevated" color="primary" rounded="xl" prepend-icon="mdi-sync"
                        :loading="syncing" :disabled="syncing || peers.length === 0" @click="startMigration">
                        {{ t('sync.start') }}
                    </v-btn>
                </template>
            </CustomCard>

            <CustomCard v-if="syncState !== 'idle'" class="mt-4" :title="t('sync.title')" :icon="stateMeta.icon"
                :icon-color="stateMeta.color">
                <div class="d-flex align-center ga-2 mb-3">
                    <span class="text-body-1 flex-grow-1">{{ syncStatus }}</span>
                    <span v-if="syncState === 'syncing' && isHost" class="text-body-2 font-weight-bold">
                        {{ progress }}%
                    </span>
                </div>
                <v-progress-linear :model-value="syncState === 'syncing' ? progress : 100"
                    :indeterminate="syncState === 'syncing' && !isHost" :color="stateMeta.color" height="8" rounded />
            </CustomCard>
        </template>

        <v-alert v-if="errorMessage" class="mt-4" type="error" variant="tonal" rounded="lg" closable
            @click:close="errorMessage = ''">
            {{ errorMessage }}
        </v-alert>
    </v-container>
</template>

<script lang="ts" setup>
import QRCode from 'qrcode'
import { joinRoom, roles, type RequestAction, type RoomWithPlugins, type RoomPlugin, type RolesPluginApi } from 'trystero'
import { useSolvesStore } from '~/stores/db/solves'
import { useSessionsStore } from '~/stores/db/sessions'
import { useTrainingPlaylistsStore } from '~/stores/db/trainingPlaylists'

const { t } = useI18n()

const solvesStore = useSolvesStore()
const sessionsStore = useSessionsStore()
const trainingPlaylistsStore = useTrainingPlaylistsStore()

// Order matters: sessions before solves, since solves reference a sessionId.
const syncStores = {
    sessions: sessionsStore,
    trainingPlaylists: trainingPlaylistsStore,
    solves: solvesStore,
} as const
type SyncStoreName = keyof typeof syncStores

type SyncBatch = { store: SyncStoreName; seq: number; rows: any[] }
type SyncDone = { totals: Record<SyncStoreName, number> }
type SyncPullResult = Record<SyncStoreName, number>
type SyncState = 'idle' | 'syncing' | 'done' | 'warning' | 'error'

const BATCH_SIZE = 500

// Code typed (or read from the URL hash) by a device joining a room.
const joinCode = ref('')
// Id other devices must use to join, as reported by trystero.
const roomId = ref('')
const joinCodeShared = computed(() => roomId.value ? encodeRoomCode(roomId.value) : '')
const joinUrl = computed(() => joinCodeShared.value
    ? `${window.location.origin}${window.location.pathname}#${joinCodeShared.value}`
    : '')
const qrDataUrl = ref('')
const connected = ref(false)
const isHost = ref(false)
const peers = ref<{ id: string }[]>([])
const copied = ref<'code' | 'link' | null>(null)

const syncing = ref(false)
const syncState = ref<SyncState>('idle')
const syncStatus = ref('')
const progress = ref(0)
const errorMessage = ref('')

const stateMeta = computed(() => ({
    idle: { icon: 'mdi-sync', color: 'primary' },
    syncing: { icon: 'mdi-sync', color: 'primary' },
    done: { icon: 'mdi-check-circle-outline', color: 'success' },
    warning: { icon: 'mdi-alert-outline', color: 'warning' },
    error: { icon: 'mdi-alert-circle-outline', color: 'error' },
}[syncState.value]))

let room: RoomWithPlugins<readonly [RoomPlugin<"roles", RolesPluginApi>]> | undefined
let unsubscribers: (() => void)[] = []
let readyCheck: RequestAction<null, boolean> | undefined
let syncBatch: RequestAction<SyncBatch, number> | undefined
let syncDone: RequestAction<SyncDone, boolean> | undefined
let syncPull: RequestAction<null, SyncPullResult> | undefined
let syncUpload: RequestAction<SyncBatch, number> | undefined

// Client: ids received from the host during this sync, so they are not sent back.
let received = emptyIdSets()

function emptyIdSets(): Record<SyncStoreName, Set<string>> {
    return { sessions: new Set(), trainingPlaylists: new Set(), solves: new Set() }
}

function storeLabel(store: SyncStoreName) {
    return t(`stores.${store}`)
}

function setStatus(state: SyncState, message: string) {
    syncState.value = state
    syncStatus.value = message
}

// base64url of the UTF-8 room id, so it fits cleanly in a URL hash.
function encodeRoomCode(id: string) {
    const bytes = new TextEncoder().encode(id)
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeRoomCode(code: string) {
    // Accept a pasted join link as well as the bare code.
    const raw = (code.includes('#') ? code.slice(code.lastIndexOf('#') + 1) : code).trim()
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const bytes = Uint8Array.from(atob(padded), c => c.charCodeAt(0))
    return new TextDecoder().decode(bytes)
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

watch(joinUrl, async (url) => {
    qrDataUrl.value = url ? await QRCode.toDataURL(url, { width: 336, margin: 1 }) : ''
})

function refreshPeers() {
    peers.value = Object.keys(room?.getUsers() ?? {}).map(id => ({ id }))
}

function setupActions() {
    unsubscribers.push(
        room!.onUserJoin(refreshPeers),
        room!.onUserLeave(refreshPeers),
    )
    refreshPeers()

    readyCheck = room?.makeAction<null, boolean>('ready-check', { kind: 'request', roles: ['admin'] })
    readyCheck?.onRequest(() => {
        received = emptyIdSets()
        progress.value = 0
        setStatus('syncing', t('status.preparing'))
        return true
    })

    // Only the host (admin) sends; clients import and ack with the row count.
    syncBatch = room?.makeAction<SyncBatch, number>('sync-batch', { kind: 'request', roles: ['admin'] })
    syncBatch?.onRequest(async ({ store, seq, rows }) => {
        const target = syncStores[store]
        if (!target) throw new Error(t('errors.unknownStore', { store }))
        await target.importBatch(rows)
        for (const row of rows) received[store].add(row.id)
        setStatus('syncing', t('status.receiving', { store: storeLabel(store), batch: seq + 1 }))
        return rows.length
    })

    syncDone = room?.makeAction<SyncDone, boolean>('sync-done', { kind: 'request', roles: ['admin'] })
    syncDone?.onRequest(async ({ totals }) => {
        await Promise.all([sessionsStore.load(), trainingPlaylistsStore.load(), solvesStore.load()])
        for (const name of Object.keys(syncStores) as SyncStoreName[]) {
            if ((await syncStores[name].count()) < totals[name]) {
                setStatus('warning', t('status.mismatch'))
                return false
            }
        }
        progress.value = 100
        setStatus('done', t('status.done'))
        return true
    })

    // Host -> client: "send me everything you have that I didn't send you".
    syncPull = room?.makeAction<null, SyncPullResult>('sync-pull', { kind: 'request', roles: ['admin'] })
    syncPull?.onRequest(async (_, { userId: hostId }) => {
        const sentCounts = { sessions: 0, trainingPlaylists: 0, solves: 0 } as SyncPullResult
        for (const name of Object.keys(syncStores) as SyncStoreName[]) {
            let seq = 0
            await syncStores[name].exportEach(async (rows) => {
                const own = rows.filter(row => !received[name].has(row.id))
                if (own.length === 0) return
                setStatus('syncing', t('status.uploading', { store: storeLabel(name), batch: seq + 1 }))
                await syncUpload!.request({ store: name, seq: seq++, rows: own }, { target: hostId, timeoutMs: 15000 })
                sentCounts[name] += own.length
            }, BATCH_SIZE)
        }
        return sentCounts
    })

    // Client -> host. Any peer may send, so the handler only accepts it on the host.
    syncUpload = room?.makeAction<SyncBatch, number>('sync-upload', { kind: 'request' })
    syncUpload?.onRequest(async ({ store, seq, rows }, { userId }) => {
        if (!isHost.value || !syncing.value) throw new Error(t('errors.notSyncing'))
        const target = syncStores[store]
        if (!target) throw new Error(t('errors.unknownStore', { store }))
        await target.importBatch(rows)
        setStatus('syncing', t('status.receivingFrom', { store: storeLabel(store), device: userId.slice(0, 8), batch: seq + 1 }))
        return rows.length
    })
}

function describeFailures(list: { userId: string; status: string }[]) {
    return list.map(f => `${f.userId.slice(0, 8)} (${f.status})`).join(', ')
}

async function sendBatch(store: SyncStoreName, seq: number, rows: any[], targets: string[]) {
    const acks = await syncBatch!.requestMany({ store, seq, rows }, { targets, timeoutMs: 15000 })
    const failed = acks.filter(ack => ack.status !== 'fulfilled')
    if (failed.length) {
        throw new Error(t('errors.batchFailed', { batch: seq + 1, store: storeLabel(store), devices: describeFailures(failed) }))
    }
}

async function broadcastAll(targets: string[], onBatch?: (rows: any[]) => void) {
    for (const name of Object.keys(syncStores) as SyncStoreName[]) {
        let seq = 0
        await syncStores[name].exportEach(async (rows) => {
            setStatus('syncing', t('status.sending', { store: storeLabel(name), batch: seq + 1 }))
            await sendBatch(name, seq++, rows, targets)
            onBatch?.(rows)
        }, BATCH_SIZE)
    }
}

async function startMigration() {
    errorMessage.value = ''
    const targets = Object.keys(room?.getUsers() ?? {})

    if (targets.length === 0) {
        errorMessage.value = t('errors.noDevices')
        return
    }

    syncing.value = true
    progress.value = 0
    setStatus('syncing', t('status.checking'))
    try {
        const results = await readyCheck?.requestMany(null, { targets, timeoutMs: 5000 })
        const everyoneReady = results?.every(r => r.status === 'fulfilled' && r.value)
        if (!everyoneReady) throw new Error(t('errors.notReady'))

        const names = Object.keys(syncStores) as SyncStoreName[]
        const totals = {} as Record<SyncStoreName, number>
        for (const name of names) totals[name] = await syncStores[name].count()
        const grandTotal = Object.values(totals).reduce((sum, n) => sum + n, 0)
        let sent = 0

        // 1. Host -> clients.
        await broadcastAll(targets, (rows) => {
            sent += rows.length
            progress.value = grandTotal ? Math.round((sent / grandTotal) * 100) : 100
        })

        // 2. Clients -> host: each client uploads what the host didn't have.
        setStatus('syncing', t('status.pulling'))
        const pulls = await syncPull!.requestMany(null, { targets, timeoutMs: 10 * 60_000 })
        const failedPulls = pulls.filter(p => p.status !== 'fulfilled')
        if (failedPulls.length) {
            throw new Error(t('errors.pullFailed', { devices: describeFailures(failedPulls) }))
        }

        // 3. With several clients, resend the host's (now merged) database so each
        //    client also gets the others' data. Rows already present are just overwritten.
        if (targets.length > 1) await broadcastAll(targets)

        for (const name of names) totals[name] = await syncStores[name].count()
        await Promise.all([sessionsStore.load(), trainingPlaylistsStore.load(), solvesStore.load()])

        const done = await syncDone!.requestMany({ totals }, { targets, timeoutMs: 10000 })
        const ok = done.every(r => r.status === 'fulfilled' && r.value)
        progress.value = 100
        if (ok) setStatus('done', t('status.done'))
        else setStatus('warning', t('status.mismatch'))
    } catch (error) {
        console.error(error)
        setStatus('error', t('status.failed'))
        errorMessage.value = (error as Error).message
    } finally {
        syncing.value = false
    }
}

async function createHost() {
    errorMessage.value = ''
    isHost.value = true
    room = joinRoom({
        appId: 'cubetrainer.net',
        use: [roles({ selfAsAdmin: true })],
    }, crypto.randomUUID())
    setupActions()
    connected.value = true
    roomId.value = (await room.getSelf()).roomId
}

async function connect(code: string) {
    errorMessage.value = ''
    let id: string
    try {
        id = decodeRoomCode(code)
        if (!id) throw new Error()
    } catch {
        errorMessage.value = t('errors.invalidCode')
        return
    }

    isHost.value = false
    room = joinRoom({
        appId: 'cubetrainer.net',
        use: [roles()],
    }, id)

    setupActions()
    connected.value = true
    roomId.value = (await room.getSelf()).roomId
}

function leave() {
    unsubscribers.forEach(unsub => unsub())
    unsubscribers = []
    room?.leave()
    room = undefined
    connected.value = false
    roomId.value = ''
    peers.value = []
    progress.value = 0
    setStatus('idle', '')
}

// Opened from the QR code / join link: join straight away and drop the hash.
const route = useRoute()
const router = useRouter()

onMounted(() => {
    const code = route.hash.slice(1)
    if (!code) return
    router.replace({ query: route.query, hash: '' })
    joinCode.value = code
    connect(code)
})

onBeforeUnmount(leave)
</script>

<style scoped>
.sync-page {
    max-width: 720px;
}

.qr-frame {
    background: #fff;
    line-height: 0;
    flex-shrink: 0;
}

.room-code-value {
    font-family: ui-monospace, monospace;
}

.join-form .v-btn {
    height: 48px;
}

@media (max-width: 599px) {
    .data-row {
        flex-direction: column;
        text-align: center;
    }

    .data-row .v-btn {
        width: 100%;
    }
}

.room-code {
    border: 1px dashed rgba(var(--v-theme-primary), 0.5);
    background: rgba(var(--v-theme-primary), 0.06);
}

.data-row,
.empty-peers {
    border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    background: rgba(var(--v-theme-on-surface), 0.02);
}
</style>

<i18n src="./sync.i18n.json"></i18n>
