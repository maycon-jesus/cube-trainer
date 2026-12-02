
type Rgb = [number, number, number]

function toRgb(hex: string): Rgb {
    const n = parseInt(hex.slice(1), 16)
    return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}

function toHex([r, g, b]: Rgb): string {
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()
}

/** `p`: weight of `b` (0..1). */
export function mix(a: string, b: string, p: number): string {
    const ca = toRgb(a)
    const cb = toRgb(b)
    return toHex(ca.map((c, i) => Math.round(c + (cb[i]! - c) * p)) as Rgb)
}

export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

const SHADE_STOPS = [0, 0.04, 0.1, 0.2, 0.36, 0.5, 0.62, 0.74, 0.84, 0.92, 1]

/** 50 → 950 ramp through `mid` at 500. */
export function scale(lightest: string, mid: string, darkest: string): Record<(typeof SHADES)[number], string> {
    return Object.fromEntries(SHADES.map((shade, i) => {
        const t = SHADE_STOPS[i]!
        const color = t <= 0.5 ? mix(lightest, mid, t / 0.5) : mix(mid, darkest, (t - 0.5) / 0.5)
        return [shade, color]
    })) as Record<(typeof SHADES)[number], string>
}

export function luminance(hex: string): number {
    const channel = (c: number) => {
        const s = c / 255
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    const [r, g, b] = toRgb(hex)
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
    return (hi + 0.05) / (lo + 0.05)
}

/** Nudges `color` towards white/black until it reaches `min` contrast; `against[0]` sets the direction. */
export function ensureContrast(color: string, against: string[], min: number): string {
    const target = luminance(against[0]!) < 0.18 ? '#FFFFFF' : '#000000'
    for (let p = 0; p <= 1; p += 0.02) {
        const candidate = mix(color, target, p)
        if (against.every(bg => contrast(candidate, bg) >= min)) return candidate
    }
    return target
}
