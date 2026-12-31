import { StreamStatsSampler, type VideoLink } from './streamStats'

const INTERVAL_MS = 1000
/** Below this the browser's own buffer is enough, and the delay stays minimal. */
const MIN_JITTER_MS = 10
/** Jitter is an average deviation: the buffer has to cover the peaks. */
const JITTER_FACTOR = 4
/** Upper bound of the delay added to the transmission. */
const MAX_BUFFER_MS = 1500
/** Shrinks to half in about 35 s, so an unstable network does not make it oscillate. */
const DECAY = 0.98

/**
 * Delays the playback of a received stream while the network is unstable, trading latency for smoothness.
 *
 * Grows at once and shrinks slowly. Has no effect in browsers without `jitterBufferTarget`.
 */
export class AdaptiveBuffer {
    private readonly sampler = new StreamStatsSampler()
    private timer: ReturnType<typeof setTimeout> | undefined
    /** Identifies the current loop: one from before a restart ends by itself. */
    private loop: symbol | undefined
    private trackId = ''
    private target = 0

    /** @param getLinks read on every sample, so it follows changes of presenter. */
    constructor(private readonly getLinks: () => VideoLink[]) { }

    start() {
        this.stop()
        this.loop = Symbol()
        void this.tick(this.loop)
    }

    stop() {
        this.loop = undefined
        clearTimeout(this.timer)
    }

    private async tick(loop: symbol) {
        try {
            await this.update(loop)
        } catch (e) {
            // A connection may close halfway through
            console.error(e)
        }
        if (this.loop === loop) this.timer = setTimeout(() => this.tick(loop), INTERVAL_MS)
    }

    private async update(loop: symbol) {
        const link = this.getLinks().find(l => l.direction === 'receive')
        const [stats] = await this.sampler.sample(link ? [link] : [])
        if (!link || !stats || this.loop !== loop) return

        if (this.trackId !== link.track.id) {
            this.trackId = link.track.id
            this.target = 0
        }
        const jitter = stats.jitter ?? 0
        const forJitter = jitter >= MIN_JITTER_MS ? jitter * JITTER_FACTOR : 0
        // Lost packets take another round trip to be sent again
        const forLoss = stats.packetLoss ? (stats.ping ?? 0) * 1.5 : 0
        const needed = Math.min(forJitter + forLoss, MAX_BUFFER_MS)
        this.target = Math.max(needed, this.target * DECAY)
        if (this.target < MIN_JITTER_MS) this.target = 0

        // Audio too, otherwise it would get ahead of the picture
        for (const receiver of link.connection.getReceivers()) {
            // null leaves the decision to the browser
            if ('jitterBufferTarget' in receiver) receiver.jitterBufferTarget = Math.round(this.target) || null
        }
    }
}
