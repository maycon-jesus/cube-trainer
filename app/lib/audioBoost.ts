/**
 * Plays the audio of a stream louder than the original.
 *
 * Media elements stop at 100%, so the amplified audio goes through Web Audio.
 * The element playing the same stream has to be muted meanwhile.
 */
export class AudioBoost {
    private context: AudioContext | undefined
    private gain: GainNode | undefined
    private source: MediaStreamAudioSourceNode | undefined

    /**
     * Needs a previous user interaction with the page, otherwise the browser keeps it silent.
     *
     * @param stream must have an audio track
     * @param factor 1 is the original volume
     */
    play(stream: MediaStream, factor: number) {
        const { context, gain } = this.setup()
        if (this.source?.mediaStream !== stream) {
            this.source?.disconnect()
            this.source = context.createMediaStreamSource(stream)
            this.source.connect(gain)
        }
        // Short ramp: abrupt changes click
        gain.gain.setTargetAtTime(factor, context.currentTime, 0.02)
        // Unconditional: the state lags behind a suspend() still in progress
        context.resume().catch(console.error)
    }

    stop() {
        this.source?.disconnect()
        this.source = undefined
        this.context?.suspend().catch(console.error)
    }

    close() {
        this.stop()
        this.context?.close().catch(console.error)
        this.context = undefined
        this.gain = undefined
    }

    private setup() {
        if (this.context && this.gain) return { context: this.context, gain: this.gain }
        const context = new AudioContext()
        const gain = context.createGain()
        // Holds back the peaks that the amplification would distort
        const limiter = context.createDynamicsCompressor()
        limiter.threshold.value = -3
        limiter.knee.value = 0
        limiter.ratio.value = 20
        limiter.attack.value = 0.003
        limiter.release.value = 0.1
        // The spec makes the compressor add gain on its own: undo it, or going past 100% would jump
        const makeupDb = -0.6 * (limiter.threshold.value - limiter.threshold.value / limiter.ratio.value)
        const compensation = context.createGain()
        compensation.gain.value = 10 ** (-makeupDb / 20)
        gain.connect(limiter).connect(compensation).connect(context.destination)
        this.context = context
        this.gain = gain
        return { context, gain }
    }
}
