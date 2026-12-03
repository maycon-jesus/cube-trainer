import { CubeColor, ColorHex, CubeEngine } from '../cube'

/**
 * Skewb engine.
 *
 * Moves use the WCA notation: `R`, `U`, `L` and `B` turn the half of the
 * puzzle around one corner by 120°, clockwise as seen looking at that corner
 * (counterclockwise with `'`):
 *
 * - `R`: down-right-back corner
 * - `U`: up-left-back corner
 * - `L`: down-left-front corner
 * - `B`: down-left-back corner
 *
 * None of them moves the up-front-right corner. Whole-puzzle rotations `x`,
 * `y` and `z` are supported too (with `'` and `2`).
 *
 * The state is modelled geometrically: every sticker has a 3D position on
 * the cube `[-1, 1]³` (x right, y up, z front) and a move rotates every
 * sticker on the turning side of the cut plane. The permutation for each
 * move is computed once from those positions, so there are no hand-written
 * move tables to get wrong.
 */

type Vec3 = [number, number, number]

const FACES = ['U', 'L', 'F', 'R', 'B', 'D'] as const
type FaceName = (typeof FACES)[number]

/** Scramble orientation: white on top, green in front. */
const FACE_COLOR: Record<FaceName, CubeColor> = {
  U: CubeColor.White,
  L: CubeColor.Orange,
  F: CubeColor.Green,
  R: CubeColor.Red,
  B: CubeColor.Blue,
  D: CubeColor.Yellow,
}

const FACE_NORMAL: Record<FaceName, Vec3> = {
  U: [0, 1, 0],
  L: [-1, 0, 0],
  F: [0, 0, 1],
  R: [1, 0, 0],
  B: [0, 0, -1],
  D: [0, -1, 0],
}

/**
 * Maps a point of a face to 2D net coordinates `[u, v]` in `[-1, 1]`, as seen
 * from outside the face (v grows downwards), matching the 3x3x3 net: U with
 * back on top, D with front on top, side faces upright.
 */
const FACE_PROJECTION: Record<FaceName, (p: Vec3) => [number, number]> = {
  U: ([x, , z]) => [x, z],
  L: ([, y, z]) => [z, -y],
  F: ([x, y]) => [x, -y],
  R: ([, y, z]) => [-z, -y],
  B: ([x, y]) => [-x, -y],
  D: ([x, , z]) => [x, -z],
}

/** How far towards the corner a corner sticker sits (must be > 0.5). */
const CORNER_OFFSET = 0.6

interface Sticker {
  face: FaceName
  position: Vec3
  /** Net coordinates of the sticker's corner, or `null` for a center. */
  corner: [number, number] | null
}

/** Sticker index = face index * 5 + slot (0 = center, 1-4 = corners). */
const STICKERS: Sticker[] = FACES.flatMap((face) => {
  const n = FACE_NORMAL[face]
  // Two unit axes spanning the face plane.
  const axes = ([0, 1, 2] as const).filter((i) => n[i] === 0)
  const stickers: Sticker[] = [{ face, position: [...n], corner: null }]
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const position: Vec3 = [...n]
      position[axes[0]!] = a * CORNER_OFFSET
      position[axes[1]!] = b * CORNER_OFFSET
      const [u, v] = FACE_PROJECTION[face](position)
      stickers.push({ face, position, corner: [Math.sign(u), Math.sign(v)] })
    }
  }
  return stickers
})

const keyOf = (p: Vec3) => p.map((c) => Math.round(c * 10)).join(',')
const STICKER_AT = new Map(STICKERS.map((s, i) => [keyOf(s.position), i]))

/** Rotates `p` by `angle` radians around the unit vector `axis` (right-hand rule). */
function rotateVec(p: Vec3, axis: Vec3, angle: number): Vec3 {
  const [kx, ky, kz] = axis
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const dot = kx * p[0] + ky * p[1] + kz * p[2]
  const cross: Vec3 = [ky * p[2] - kz * p[1], kz * p[0] - kx * p[2], kx * p[1] - ky * p[0]]
  return [0, 1, 2].map((i) => p[i]! * cos + cross[i]! * sin + axis[i]! * dot * (1 - cos)) as Vec3
}

/**
 * Builds the permutation for turning every sticker with `selects(position)`
 * by `angle` around `axis`: `perm[dst] = src`.
 */
function buildPermutation(axis: Vec3, angle: number, selects: (p: Vec3) => boolean): number[] {
  const len = Math.hypot(...axis)
  const unit = axis.map((c) => c / len) as Vec3
  const perm = STICKERS.map((_, i) => i)
  STICKERS.forEach((sticker, src) => {
    if (!selects(sticker.position)) return
    const dst = STICKER_AT.get(keyOf(rotateVec(sticker.position, unit, angle)))
    if (dst === undefined) {
      throw new Error('skewb: rotation does not map stickers onto stickers')
    }
    perm[dst] = src
  })
  return perm
}

/** Corner of each turn, as signs of [x, y, z]. */
const TURN_CORNERS: Record<string, Vec3> = {
  R: [1, -1, -1],
  U: [-1, 1, -1],
  L: [-1, -1, 1],
  B: [-1, -1, -1],
}

/** Rotation axes, following the 3x3x3 convention: x like R, y like U, z like F. */
const ROTATION_AXES: Record<string, Vec3> = {
  x: [1, 0, 0],
  y: [0, 1, 0],
  z: [0, 0, 1],
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Clockwise seen from the tip of the axis is a negative right-hand angle. */
const MOVES: Record<string, number[]> = {}
for (const [name, corner] of Object.entries(TURN_CORNERS)) {
  MOVES[name] = buildPermutation(corner, (-2 * Math.PI) / 3, (p) => dot(p, corner) > 0)
}
for (const [name, axis] of Object.entries(ROTATION_AXES)) {
  MOVES[name] = buildPermutation(axis, -Math.PI / 2, () => true)
}

const MOVE_PATTERN = /^([RULBxyz])(2|'|2')?$/

export class Engine extends CubeEngine {
  /** Color of each sticker, indexed like {@link STICKERS}. */
  stickers: CubeColor[] = STICKERS.map((s) => FACE_COLOR[s.face])

  applyMove(move: string): void {
    const match = MOVE_PATTERN.exec(move.trim())
    if (!match) {
      throw new Error('invalid move: ' + move)
    }

    const [, base, suffix = ''] = match
    const isTurn = base! in TURN_CORNERS
    // A corner turn has order 3 and a rotation order 4.
    const order = isTurn ? 3 : 4
    let times = suffix.startsWith('2') ? 2 : 1
    if (suffix.endsWith("'")) {
      times = order - times
    }

    const perm = MOVES[base!]!
    for (let t = 0; t < times; t++) {
      this.stickers = perm.map((src) => this.stickers[src]!)
    }
  }

  applyMoves(moves: string[]): void {
    for (const move of moves) {
      this.applyMove(move)
    }
  }

  /** Whether every face shows a single color. */
  isSolved(): boolean {
    return FACES.every((_, f) => {
      const face = this.stickers.slice(f * 5, f * 5 + 5)
      return face.every((c) => c === face[0])
    })
  }

  /**
   * Renders the unfolded net (U on top, L F R B in the middle row, D at the
   * bottom), each face drawn as a center diamond plus four corner triangles.
   */
  renderSvg(): string {
    const faceSize = 52
    const gap = 2
    const stroke = '#00000073'
    const half = faceSize / 2

    const layout: Record<FaceName, [number, number]> = {
      U: [1, 0],
      L: [0, 1],
      F: [1, 1],
      R: [2, 1],
      B: [3, 1],
      D: [1, 2],
    }

    const shapes: string[] = []
    STICKERS.forEach((sticker, i) => {
      const [col, row] = layout[sticker.face]
      const cx = col * (faceSize + gap) + half
      const cy = row * (faceSize + gap) + half
      // Net coordinates in [-1, 1] to SVG pixels.
      const pt = (u: number, v: number) => `${cx + u * half},${cy + v * half}`

      const points = sticker.corner
        ? [pt(...sticker.corner), pt(sticker.corner[0], 0), pt(0, sticker.corner[1])]
        : [pt(0, -1), pt(1, 0), pt(0, 1), pt(-1, 0)]

      shapes.push(
        `<polygon points="${points.join(' ')}" fill="${ColorHex[this.stickers[i]!]}" ` +
        `stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`,
      )
    })

    const width = 4 * faceSize + 3 * gap
    const height = 3 * faceSize + 2 * gap

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
      `viewBox="0 0 ${width} ${height}">` +
      shapes.join('') +
      `</svg>`
    )
  }

  /** Same as {@link renderSvg} but as a `data:` URI, ready for an `<img :src>`. */
  renderSvgDataUri(): string {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(this.renderSvg())}`
  }
}
