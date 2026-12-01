import { joinRoom, roles, type DataPayload, type PeerInfo, type RequestAction, type RolesPluginApi, type RoomError, type RoomPlugin, type RoomWithPlugins, type Unsubscribe } from "trystero"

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
    /** The room base passed to `P2P` is empty or contains `~`. */
    | 'invalid-room-base'
    /** Joining or creating the room failed for another reason. */
    | 'join-failed'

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

/** Turns trystero's self-certifying room id (`<roomBase>~<adminUserId>`) into the room code. */
export function encodeRoomId(roomId: string): string {
    return roomId.slice(roomId.lastIndexOf('~') + 1)
}

/**
 * Accepts the room code or a full room id (`<roomBase>~<adminUserId>`).
 * @throws {P2PError} `invalid-code` when the code is not a valid room code.
 */
export function decodeRoomId(code: string, roomBase: string): string {
    const prefix = `${roomBase}~`
    const trimmed = code.trim()
    const userId = trimmed.startsWith(prefix) ? trimmed.slice(prefix.length) : trimmed
    // Only reject what can never be a user id, so a new trystero id format keeps working
    if (!userId || userId.includes('~') || /\s/.test(userId)) throw new P2PError('invalid-code')
    return prefix + userId
}

export class P2P {
    private room: RoomWithPlugins<readonly [RoomPlugin<"roles", RolesPluginApi>]> | undefined
    public peers: Ref<Record<string, Peer>> = ref({})
    private unsubscribers: Unsubscribe[] = []
    public connected: Ref<boolean> = ref(false)
    public isHost: Ref<boolean> = ref(false)
    public roomId: Ref<string> = ref('')
    public error: Ref<P2PError | undefined> = ref(undefined)
    private fatalCodes = new Set(['relay-failed', 'room-full', 'banned', 'identity-failed', 'plugin-failed'])
    private onJoinCb: () => void = () => { }
    private pingAction: RequestAction<null, null> | undefined
    private static PING_INTERVAL_MS = 3000
    private static PING_TIMEOUT_MS = 2000

    constructor(private readonly roomBase: string) {
        if (!roomBase || roomBase.includes('~')) {
            throw new P2PError('invalid-room-base', `Invalid room base "${roomBase}": must be non-empty and must not contain "~"`)
        }
    }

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
    }

    /** @throws {P2PError} */
    async createRoom() {
        await this.enterRoom(this.roomBase, true)
    }

    /**
     * Joins the room from a room code or a join link's hash.
     * @throws {P2PError} `invalid-code` for a malformed code, or the code of whatever made joining fail.
     */
    async joinRoom(code: string) {
        await this.enterRoom(decodeRoomId(code, this.roomBase), false)
    }

    private async enterRoom(roomId: string, host: boolean) {
        try {
            this.room = joinRoom({
                appId: 'cubetrainer.net',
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
        this.roomId.value = encodeRoomId((await this.room.getSelf()).roomId)
        this.connected.value = true
        this.onJoinCb()
    }

    private setupEvents() {
        if (!this.room) return
        const errUn = this.room.onError((err) => {
            if (this.fatalCodes.has(err.code)) {
                this.error.value = P2PError.from(err)
                this.reset()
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
        if (!this.room) return;
        for (const un of this.unsubscribers) {
            un()
        }
        this.pingAction = undefined
        this.room = undefined
        this.peers.value = {}
        this.unsubscribers = []
        this.connected.value = false
        this.isHost.value = false
        this.roomId.value = ""
    }
}