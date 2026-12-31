/** The video track exchanged with one participant. */
export type VideoLink = {
    peerId: string
    connection: RTCPeerConnection
    track: MediaStreamTrack
    direction: 'send' | 'receive'
}

/** Undefined fields are not measured yet or not reported by the browser. */
export type StreamStats = {
    peerId: string
    /** Round-trip time in ms. */
    ping?: number
    /** Video bits per second since the previous sample. */
    bitrate?: number
    /** Estimated upload capacity in bits per second. Sender only. */
    availableBitrate?: number
    width?: number
    height?: number
    fps?: number
    codec?: string
    /** 0 to 1. */
    packetLoss?: number
    /** In ms. Receiver only. */
    jitter?: number
    /** Average time frames waited in the buffer since the previous sample, in ms. Receiver only. */
    buffer?: number
    /** Total since the share started. Receiver only. */
    droppedFrames?: number
    /** What is holding the quality back. Sender only. */
    limitation?: 'none' | 'cpu' | 'bandwidth' | 'other'
    /** `relay` goes through a TURN server; the others are direct. */
    route?: 'local' | 'internet' | 'relay'
}

type Counters = { timestamp: number, bytes: number, packets: number, lost: number, bufferDelay: number, buffered: number }
// Loose: the DOM types miss fields and browsers differ in what they report
type Stat = Record<string, unknown> & { id: string, type: string, timestamp: number }

const num = (value: unknown) => typeof value === 'number' ? value : undefined
const toMs = (seconds: unknown) => typeof seconds === 'number' ? seconds * 1000 : undefined

function statsOf(report: RTCStatsReport) {
    const stats: Stat[] = []
    report.forEach((stat: Stat) => stats.push(stat))
    return stats
}

/** Candidate pair in use. Firefox has no `selectedCandidatePairId`. */
function selectedPair(stats: Stat[]) {
    const id = stats.find(s => s.type === 'transport' && s.selectedCandidatePairId)?.selectedCandidatePairId
    const pairs = stats.filter(s => s.type === 'candidate-pair')
    return pairs.find(s => s.id === id)
        ?? pairs.find(s => s.selected)
        ?? pairs.find(s => s.nominated && s.state === 'succeeded')
}

function routeOf(stats: Stat[], pair: Stat | undefined): StreamStats['route'] {
    const types = [pair?.localCandidateId, pair?.remoteCandidateId]
        .map(id => stats.find(s => s.id === id)?.candidateType)
    if (!types.some(Boolean)) return undefined
    if (types.includes('relay')) return 'relay'
    return types.every(type => type === 'host') ? 'local' : 'internet'
}

/** Reads WebRTC stats. Keeps the previous counters, since rates need two samples. */
export class StreamStatsSampler {
    private previous = new Map<string, Counters>()

    async sample(links: VideoLink[]): Promise<StreamStats[]> {
        const next = new Map<string, Counters>()
        const result = await Promise.all(links.map(link => this.sampleLink(link, next)))
        this.previous = next
        return result
    }

    private async sampleLink({ peerId, connection, track, direction }: VideoLink, next: Map<string, Counters>): Promise<StreamStats> {
        const sending = direction === 'send'
        const endpoint = sending
            ? connection.getSenders().find(s => s.track === track)
            : connection.getReceivers().find(r => r.track === track)
        const [all, media] = await Promise.all([
            connection.getStats().then(statsOf),
            endpoint ? endpoint.getStats().then(statsOf) : [],
        ])

        const pair = selectedPair(all)
        const result: StreamStats = { peerId, ping: toMs(pair?.currentRoundTripTime), route: routeOf(all, pair) }
        if (sending) result.availableBitrate = num(pair?.availableOutgoingBitrate)

        const rtp = media.find(s => s.type === (sending ? 'outbound-rtp' : 'inbound-rtp'))
        if (!rtp) return result

        const counters: Counters = {
            timestamp: rtp.timestamp,
            bytes: num(sending ? rtp.bytesSent : rtp.bytesReceived) ?? 0,
            packets: num(rtp.packetsReceived) ?? 0,
            lost: num(rtp.packetsLost) ?? 0,
            bufferDelay: num(rtp.jitterBufferDelay) ?? 0,
            buffered: num(rtp.jitterBufferEmittedCount) ?? 0,
        }
        const key = `${peerId}:${track.id}`
        const before = this.previous.get(key)
        next.set(key, counters)

        if (before && counters.timestamp > before.timestamp) {
            const seconds = (counters.timestamp - before.timestamp) / 1000
            result.bitrate = Math.max(0, counters.bytes - before.bytes) * 8 / seconds
            if (!sending) {
                // The lost counter may go down when late packets arrive
                const lost = Math.max(0, counters.lost - before.lost)
                const expected = lost + counters.packets - before.packets
                result.packetLoss = expected > 0 ? lost / expected : 0
                const frames = counters.buffered - before.buffered
                if (frames > 0) result.buffer = toMs((counters.bufferDelay - before.bufferDelay) / frames)
            }
        }

        result.width = num(rtp.frameWidth)
        result.height = num(rtp.frameHeight)
        result.fps = num(rtp.framesPerSecond)
        const mimeType = media.find(s => s.id === rtp.codecId)?.mimeType
        if (typeof mimeType === 'string') result.codec = mimeType.replace(/^video\//i, '')

        if (sending) {
            // Loss as reported back by the viewer
            result.packetLoss = num(media.find(s => s.type === 'remote-inbound-rtp')?.fractionLost)
            result.limitation = rtp.qualityLimitationReason as StreamStats['limitation']
        } else {
            result.jitter = toMs(rtp.jitter)
            result.droppedFrames = num(rtp.framesDropped)
        }
        return result
    }
}
