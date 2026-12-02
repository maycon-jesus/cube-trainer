import type { TurnServerConfig } from 'trystero'

/** TURN servers for P2P sync. Empty when not configured, so peers fall back to STUN only. */
export default defineEventHandler((event): TurnServerConfig[] => {
    const { turn } = useRuntimeConfig(event)
    setHeader(event, 'Cache-Control', 'no-store')

    const urls = turn.urls.split(',').map(u => u.trim()).filter(Boolean)
    if (!urls.length) return []

    return [{ urls, username: turn.username, credential: turn.credential }]
})
