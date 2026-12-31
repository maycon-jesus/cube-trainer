import { joinRoom, type Room, type SharedState, type Unsubscribe } from 'trystero'
import { AdaptiveBuffer } from './adaptiveBuffer'
import { generateRoomCode, P2PError, ROOM_CODE_ALPHABET } from './p2p'
import type { VideoLink } from './streamStats'

/** Longer than the sync code: here the code alone gives access to the room. */
const ROOM_CODE_LENGTH = 10
const ROOM_CODE_PATTERN = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`)

const FATAL_CODES = new Set(['relay-failed', 'room-full', 'banned', 'identity-failed', 'plugin-failed'])

/** Upper bound per viewer. WebRTC still adapts to the available bandwidth. */
const MAX_BITRATE = 20_000_000
const MAX_FRAME_RATE = 30
/** Leaving does not wait longer than this for the final state update. */
const LEAVE_GRACE_MS = 300

/** Who is presenting. `shareId` ties the state to one specific media stream. */
type Presenter = { peerId: string, shareId: string }
type Share = { shareId: string, stream: MediaStream }

export function captureScreen() {
    return navigator.mediaDevices.getDisplayMedia({
        video: {
            width: { ideal: 3840 },
            height: { ideal: 2160 },
            frameRate: { ideal: MAX_FRAME_RATE },
        },
        // Voice processing degrades system audio
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
}

export function stopStream(stream: MediaStream) {
    for (const track of stream.getTracks()) track.stop()
}

/**
 * Room without a host: every participant may present, one at a time.
 *
 * The presenter lives in a last-write-wins state shared by all peers. Whoever is
 * presenting stops as soon as the state names someone else, so simultaneous
 * starts also converge to a single presenter.
 */
export class ScreenShareRoom {
    public readonly code = ref('')
    public readonly error = shallowRef<P2PError>()
    public readonly peerIds = ref<string[]>([])

    // Shallow: a MediaStream does not work behind a reactive proxy
    private readonly local = shallowRef<Share>()
    private readonly remote = shallowRef<Record<string, Share>>({})
    private readonly presenter = shallowRef<Presenter | null>(null)

    public readonly isPresenting = computed(() => this.local.value !== undefined)
    /** The other participant presenting now. Ignores one that left without ending the share. */
    public readonly remotePresenter = computed(() => {
        const current = this.presenter.value
        return current && this.peerIds.value.includes(current.peerId) ? current : null
    })
    /** Stream to show. Undefined while the presenter's media has not arrived yet. */
    public readonly stream = computed(() => {
        if (this.local.value) return this.local.value.stream
        const current = this.remotePresenter.value
        const share = current ? this.remote.value[current.peerId] : undefined
        return share?.shareId === current?.shareId ? share?.stream : undefined
    })

    private room: Room | undefined
    private state: SharedState<Presenter | null> | undefined
    private selfId = ''
    private unsubscribers: Unsubscribe[] = []
    private readonly buffer = new AdaptiveBuffer(() => this.getVideoLinks())

    /** @param onReplaced called when another participant takes over this device's share. */
    constructor(private readonly onReplaced: () => void) { }

    /** @throws {P2PError} */
    async create() {
        await this.enter(generateRoomCode(ROOM_CODE_LENGTH))
    }

    /**
     * @param input room code or full room link
     * @throws {P2PError} `invalid-code` if malformed.
     */
    async join(input: string) {
        const code = input.split('#').pop()!.trim().toUpperCase()
        if (!ROOM_CODE_PATTERN.test(code)) throw new P2PError('invalid-code')
        await this.enter(code)
    }

    private async enter(code: string) {
        await this.leave()
        this.error.value = undefined
        try {
            // Ephemeral identity: two tabs of the same browser are two participants
            const room = joinRoom({ appId: 'cubetrainer.net/screenshare', identity: 'none' }, code)
            this.room = room
            this.code.value = code
            this.setup(room)
            this.buffer.start()
            const self = await room.getSelf()
            if (this.room !== room) return
            this.selfId = self.peerId
            this.reconcile()
        } catch (e) {
            await this.leave()
            throw P2PError.from(e)
        }
    }

    private setup(room: Room) {
        const state = room.makeState<Presenter>('presenter')
        this.state = state
        this.unsubscribers.push(
            state.onChange(() => this.reconcile()),
            room.onPeerJoin(({ peerId }) => {
                this.refreshPeers()
                // Late joiners need the ongoing share
                if (this.local.value) void this.sendTo(peerId, this.local.value)
            }),
            room.onPeerLeave(({ peerId }) => {
                this.refreshPeers()
                const { [peerId]: _, ...rest } = this.remote.value
                this.remote.value = rest
            }),
            room.onPeerStream((stream, { peerId, metadata }) => {
                const shareId = (metadata as { shareId?: unknown } | undefined)?.shareId
                if (typeof shareId !== 'string') return
                this.remote.value = { ...this.remote.value, [peerId]: { shareId, stream } }
            }),
            room.onError((err) => {
                console.error(err)
                const fatal = FATAL_CODES.has(err.code)
                // One failed peer is not worth an alert when others are connected
                if (!fatal && this.peerIds.value.length > 0) return
                this.error.value = P2PError.from(err)
                if (fatal) void this.leave()
            }),
        )
    }

    private refreshPeers() {
        this.peerIds.value = Object.keys(this.room?.getPeers() ?? {})
        if (this.peerIds.value.length > 0) this.error.value = undefined
    }

    /** Applies the shared state to this device. */
    private reconcile() {
        if (!this.state || !this.selfId) return
        const current = this.state.get()
        this.presenter.value = current
        const local = this.local.value

        if (!local) {
            // Left over from a share this device already ended
            if (current?.peerId === this.selfId) this.publish(null)
        } else if (!current) {
            // Someone else's stop crossed with this start
            this.publish({ peerId: this.selfId, shareId: local.shareId })
        } else if (current.peerId !== this.selfId) {
            this.stopLocal()
            this.onReplaced()
        }
    }

    private publish(value: Presenter | null) {
        return this.state?.set(value).catch(console.error)
    }

    /** Presents `stream`, replacing whoever is presenting. Takes ownership of the stream. */
    async present(stream: MediaStream) {
        const room = this.room
        const [video] = stream.getVideoTracks()
        if (!room || !this.selfId || !video || video.readyState === 'ended') {
            stopStream(stream)
            return
        }
        this.stopLocal()

        // Sharp text matters more than smooth motion
        video.contentHint = 'detail'
        const share: Share = { shareId: crypto.randomUUID(), stream }
        // The browser's own "stop sharing" button
        video.addEventListener('ended', () => {
            if (this.local.value === share) void this.stop()
        })

        this.local.value = share
        await this.publish({ peerId: this.selfId, shareId: share.shareId })
        await Promise.all(this.peerIds.value.map(id => this.sendTo(id, share)))
    }

    /** Ends this device's share. */
    async stop() {
        if (!this.local.value) return
        const { shareId } = this.local.value
        this.stopLocal()
        if (this.state?.get()?.shareId === shareId) await this.publish(null)
    }

    private stopLocal() {
        const share = this.local.value
        if (!share) return
        this.local.value = undefined
        this.room?.removeStream(share.stream)
        stopStream(share.stream)
    }

    private async sendTo(peerId: string, share: Share) {
        const room = this.room
        if (!room || this.local.value !== share) return
        try {
            await room.addStream(share.stream, { target: peerId, metadata: { shareId: share.shareId } })
            const connection = room.getPeers()[peerId]?.connection
            if (connection && this.local.value === share) await this.tuneQuality(connection, share)
        } catch (e) {
            console.error(e)
        }
    }

    /** Keeps the full resolution, dropping frames first when bandwidth is short. */
    private async tuneQuality(connection: RTCPeerConnection, { stream }: Share) {
        const [track] = stream.getVideoTracks()

        const apply = async () => {
            const sender = connection.getSenders().find(s => s.track === track)
            if (!sender) return
            const params = sender.getParameters()
            if (!params.encodings?.length) return
            for (const encoding of params.encodings) {
                encoding.maxBitrate = MAX_BITRATE
                encoding.maxFramerate = MAX_FRAME_RATE
                encoding.scaleResolutionDownBy = 1
            }
            await sender.setParameters({ ...params, degradationPreference: 'maintain-resolution' } as RTCRtpSendParameters)
        }

        // Some browsers only expose the encodings once the track is negotiated
        const onSignaling = () => {
            if (connection.signalingState !== 'stable') return
            connection.removeEventListener('signalingstatechange', onSignaling)
            apply().catch(console.error)
        }
        connection.addEventListener('signalingstatechange', onSignaling)
        await apply()
    }

    /** Connections carrying the current share: every viewer when presenting, otherwise the presenter. */
    public getVideoLinks(): VideoLink[] {
        const track = this.stream.value?.getVideoTracks()[0]
        const peers = this.room?.getPeers()
        if (!track || !peers) return []
        const direction = this.isPresenting.value ? 'send' : 'receive'
        const ids = this.isPresenting.value ? this.peerIds.value : [this.remotePresenter.value!.peerId]
        return ids.flatMap((peerId) => {
            const connection = peers[peerId]?.connection
            return connection ? [{ peerId, connection, track, direction }] : []
        })
    }

    async leave() {
        const room = this.room
        if (!room) return
        const stopping = this.stop()
        this.buffer.stop()

        for (const unsubscribe of this.unsubscribers) unsubscribe()
        this.unsubscribers = []
        this.room = undefined
        this.state = undefined
        this.selfId = ''
        this.code.value = ''
        this.peerIds.value = []
        this.remote.value = {}
        this.presenter.value = null

        await Promise.race([stopping, new Promise(resolve => setTimeout(resolve, LEAVE_GRACE_MS))])
        await room.leave().catch(console.error)
    }
}
