import { joinRoom, roles, type TurnServerConfig, type DataPayload, type PeerInfo, type RequestAction, type RolesPluginApi, type RoomError, type RoomPlugin, type RoomWithPlugins, type Unsubscribe } from "trystero"

export class Peer {
    public id: string
    public info: PeerInfo
    /** Round-trip time in ms. -1 = timeout/unreachable, 0 = not measured yet */
    public ping: number = 0

    constructor(id: string, info: PeerInfo) {
        this.id = id
        this.info = info
    }

    public setPing(ms: number) {
        this.ping = ms
    }
}

export type P2PErrorCode =
    | RoomError['code']
    /** The room code or link could not be decoded. */
    | 'invalid-code'
    /** Joining or creating the room failed for another reason. */
    | 'join-failed'
    /** Guest: no host showed up in time. */
    | 'host-not-found'

/** Error with a stable `code` the UI can translate. `message` only carries technical details. */
export class P2PError extends Error {
    public readonly code: P2PErrorCode

    constructor(code: P2PErrorCode, message = '', options?: ErrorOptions) {
        super(message, options)
        this.name = 'P2PError'
        this.code = code
    }

    /** Wraps anything thrown (or a trystero RoomError) into a P2PError. */
    static from(err: unknown, fallback: P2PErrorCode = 'join-failed'): P2PError {
        if (err instanceof P2PError) return err
        if (typeof err === 'object' && err !== null && typeof (err as RoomError).code === 'string') {
            const roomErr = err as RoomError
            return new P2PError(roomErr.code, roomErr.message ?? '', { cause: err })
        }
        return new P2PError(fallback, err instanceof Error ? err.message : String(err ?? ''), { cause: err })
    }
}

/**
 * - `disconnected`: not in a room.
 * - `connecting`: in the room, but the guest has not reached the host yet.
 * - `connected`: the host is in its room, or the guest reached the host.
 */
export type P2PStatus = 'disconnected' | 'connecting' | 'connected'

/**
 * TURN relay from /api/turn, used only when a direct connection fails
 * (e.g. a peer behind a symmetric NAT). Fetched once per page load.
 */
let turnConfigPromise: Promise<TurnServerConfig[]> | undefined

function getTurnConfig() {
    turnConfigPromise ??= $fetch<TurnServerConfig[]>('/api/turn').catch((e) => {
        console.error(e)
        turnConfigPromise = undefined // retry on the next join
        return [] // STUN only
    })
    return turnConfigPromise
}

/** Without ambiguous chars (0/O, 1/I/L). */
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const ROOM_CODE_LENGTH = 6

/** Random room code, unique per room. */
function generateRoomCode() {
    const max = 256 - (256 % ROOM_CODE_ALPHABET.length) // avoids modulo bias
    let code = ''
    while (code.length < ROOM_CODE_LENGTH) {
        for (const byte of crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH))) {
            if (byte >= max || code.length >= ROOM_CODE_LENGTH) continue
            code += ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]
        }
    }
    return code
}

export class P2P {
    private room: RoomWithPlugins<readonly [RoomPlugin<"roles", RolesPluginApi>]> | undefined
    public peers: Ref<Record<string, Peer>> = ref({})
    private unsubscribers: Unsubscribe[] = []
    public status: Ref<P2PStatus> = ref('disconnected')
    public isHost: Ref<boolean> = ref(false)
    public roomId: Ref<string> = ref('')
    public error: Ref<P2PError | undefined> = ref(undefined)
    private fatalCodes = new Set(['relay-failed', 'room-full', 'banned', 'identity-failed', 'plugin-failed'])
    private onJoinCb: () => void = () => { }
    private pingAction: RequestAction<null, null> | undefined
    private static PING_INTERVAL_MS = 3000
    private static PING_TIMEOUT_MS = 2000
    /** Guest: how long to wait for the host before giving up. */
    private static HOST_TIMEOUT_MS = 20_000
    private hostTimer: ReturnType<typeof setTimeout> | undefined
    /** Guest: last non-fatal error while waiting for the host, reported if the wait times out. */
    private pendingError: P2PError | undefined

    refreshPeers() {
        if (!this.room) return
        const current = this.peers.value
        const next: Record<string, Peer> = {}
        for (const [id, info] of Object.entries(this.room.getPeers())) {
            const existing = current[id]
            if (existing) {
                existing.info = info
                next[id] = existing
            } else {
                next[id] = new Peer(id, info)
            }
        }
        this.peers.value = next
        this.updateStatus()
    }

    /** Guest: stays `connecting` (with a timeout) until the host is first reached. */
    private updateStatus() {
        if (!this.room) return
        if (this.isHost.value || Object.keys(this.peers.value).length > 0) this.status.value = 'connected'
        if (this.status.value === 'connected') {
            this.clearHostTimer()
            this.pendingError = undefined
            return
        }
        if (this.hostTimer) return
        this.hostTimer = setTimeout(() => {
            this.hostTimer = undefined
            const error = this.pendingError ?? new P2PError('host-not-found')
            void this.disconnect().finally(() => { this.error.value = error })
        }, P2P.HOST_TIMEOUT_MS)
    }

    private clearHostTimer() {
        clearTimeout(this.hostTimer)
        this.hostTimer = undefined
    }

    /** @throws {P2PError} */
    async createRoom() {
        await this.enterRoom(generateRoomCode(), true)
    }

    /**
     * @param roomId `<code>~<adminUserId>`
     * @throws {P2PError} `invalid-code` if malformed.
     */
    async joinRoom(roomId: string) {
        const id = roomId.trim()
        const valid = /^[^~\s]+~[^~\s]+$/.test(id)
        if (!valid) throw new P2PError('invalid-code')
        await this.enterRoom(id, false)
    }

    private async enterRoom(roomId: string, host: boolean) {
        try {
            this.status.value = 'connecting'
            const turnConfig = await getTurnConfig()
            this.room = joinRoom({
                appId: 'cubetrainer.net',
                turnConfig,
                use: [host ? roles({ selfAsAdmin: true }) : roles()],
            }, roomId)
            this.isHost.value = host
            await this.onRoomJoined()
        } catch (e) {
            this.reset()
            throw P2PError.from(e)
        }
    }

    public onJoin(cb: () => void) {
        this.onJoinCb = cb
    }

    private async onRoomJoined() {
        if (!this.room) return
        this.error.value = undefined
        this.setupEvents()
        this.setupPing()
        this.roomId.value = (await this.room.getSelf()).roomId
        this.updateStatus()
        this.onJoinCb()
    }

    private setupEvents() {
        if (!this.room) return
        const errUn = this.room.onError((err) => {
            if (this.fatalCodes.has(err.code)) {
                this.error.value = P2PError.from(err)
                this.reset()
            } else if (this.status.value === 'connecting') {
                this.pendingError = P2PError.from(err)
            }
            console.error(err)
        })
        this.unsubscribers.push(errUn)


        this.unsubscribers.push(this.room.onUserJoin(({ peerId }) => {
            this.refreshPeers()
            void this.pingPeer(peerId)
        }))
        this.unsubscribers.push(this.room.onUserLeave(() => this.refreshPeers()))
    }

    private setupPing() {
        const action = this.makeRequestAction<null, null>('__ping')
        this.unsubscribers.push(action.onRequest(() => null))
        this.pingAction = action
        const interval = setInterval(() => this.pingAll(), P2P.PING_INTERVAL_MS)
        this.unsubscribers.push(() => clearInterval(interval))
    }

    private pingAll() {
        for (const id of this.getAllPeersIds()) {
            void this.pingPeer(id)
        }
    }

    public async pingPeer(id: string) {
        if (!this.pingAction) return
        const start = performance.now()
        let ms: number
        try {
            await this.pingAction.request(null, { target: id, timeoutMs: P2P.PING_TIMEOUT_MS })
            ms = Math.round(performance.now() - start)
        } catch {
            ms = -1
        }
        // access through the reactive proxy so the UI updates
        this.peers.value[id]?.setPing(ms)
    }

    makeMessageAction<T extends DataPayload>(name: string) {
        return this.room!.makeAction<T>(name as never, { kind: 'message' })
    }

    makeRequestAction<S extends DataPayload, R extends DataPayload>(name: string) {
        return this.room!.makeAction<S, R>(name as never, { kind: 'request' })
    }

    public async disconnect() {
        if (!this.room) return;
        await this.room.leave()
        this.reset()
    }

    public getAllPeersIds() {
        return Object.keys(this.peers.value)
    }

    private reset() {
        this.clearHostTimer()
        this.pendingError = undefined
        this.status.value = 'disconnected'
        if (!this.room) return;
        for (const un of this.unsubscribers) {
            un()
        }
        this.pingAction = undefined
        this.room = undefined
        this.peers.value = {}
        this.unsubscribers = []
        this.isHost.value = false
        this.roomId.value = ""
    }
}