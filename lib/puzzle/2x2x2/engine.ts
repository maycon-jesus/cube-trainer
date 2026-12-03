import { CubeColor, ColorHex, CubeEngine } from '../cube'

/**
 * 2x2x2 engine.
 *
 * Supports the face turns `R U F L D B`, the wide moves `Rw Uw Fw Lw Dw Bw`
 * (on a 2x2x2 they turn the whole puzzle) and the rotations `x y z`, each
 * with `'` and `2`.
 *
 * Like the skewb engine, the state is modelled geometrically: every sticker
 * has a 3D position on the cube `[-1, 1]³` (x right, y up, z front) and a move
 * rotates every sticker on the turning side of the cut plane. The permutation
 * for each move is computed once from those positions, so there are no
 * hand-written move tables to get wrong.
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

interface Sticker {
  face: FaceName
  position: Vec3
  /** Cell of the sticker in its face's 2x2 grid. */
  col: number
  row: number
}

const STICKERS: Sticker[] = FACES.flatMap((face) => {
  const n = FACE_NORMAL[face]
  // Two unit axes spanning the face plane.
  const axes = ([0, 1, 2] as const).filter((i) => n[i] === 0)
  const stickers: Sticker[] = []
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const position: Vec3 = [...n]
      position[axes[0]!] = a * 0.5
      position[axes[1]!] = b * 0.5
      const [u, v] = FACE_PROJECTION[face](position)
      stickers.push({ face, position, col: u > 0 ? 1 : 0, row: v > 0 ? 1 : 0 })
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
  const perm = STICKERS.map((_, i) => i)
  STICKERS.forEach((sticker, src) => {
    if (!selects(sticker.position)) return
    const dst = STICKER_AT.get(keyOf(rotateVec(sticker.position, axis, angle)))
    if (dst === undefined) {
      throw new Error('2x2x2: rotation does not map stickers onto stickers')
    }
    perm[dst] = src
  })
  return perm
}

/** Rotations follow the 3x3x3 convention: x like R, y like U, z like F. */
const ROTATION_FACE: Record<string, FaceName> = { x: 'R', y: 'U', z: 'F' }

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Clockwise seen from outside the face is a negative right-hand angle. */
const QUARTER = -Math.PI / 2

const MOVES: Record<string, number[]> = {}
for (const face of FACES) {
  const normal = FACE_NORMAL[face]
  MOVES[face] = buildPermutation(normal, QUARTER, (p) => dot(p, normal) > 0)
  MOVES[face + 'w'] = buildPermutation(normal, QUARTER, () => true)
}
for (const [name, face] of Object.entries(ROTATION_FACE)) {
  MOVES[name] = buildPermutation(FACE_NORMAL[face], QUARTER, () => true)
}

const MOVE_PATTERN = /^([RUFLDB]w?|[xyz])(2|'|2')?$/

export class Engine extends CubeEngine {
  /** Color of each sticker, indexed like {@link STICKERS}. */
  stickers: CubeColor[] = STICKERS.map((s) => FACE_COLOR[s.face])

  applyMove(move: string): void {
    const match = MOVE_PATTERN.exec(move.trim())
    if (!match) {
      throw new Error('invalid move: ' + move)
    }

    const [, base, suffix = ''] = match
    let times = suffix.startsWith('2') ? 2 : 1
    if (suffix.endsWith("'")) {
      times = 4 - times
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
      const face = this.stickers.slice(f * 4, f * 4 + 4)
      return face.every((c) => c === face[0])
    })
  }

  /**
   * Renders the unfolded net (U on top, L F R B in the middle row, D at the
   * bottom), with the same overall size as the 3x3x3 net.
   */
  renderSvg(): string {
    const sticker = 25
    const gap = 2
    const stroke = '#00000073'
    const radius = 2

    const face = sticker * 2 + gap // side length of one 2x2 face
    const layout: Record<FaceName, [number, number]> = {
      U: [1, 0],
      L: [0, 1],
      F: [1, 1],
      R: [2, 1],
      B: [3, 1],
      D: [1, 2],
    }

    const rects = STICKERS.map((s, i) => {
      const [fcol, frow] = layout[s.face]
      const x = fcol * (face + gap) + s.col * (sticker + gap)
      const y = frow * (face + gap) + s.row * (sticker + gap)
      return (
        `<rect x="${x}" y="${y}" width="${sticker}" height="${sticker}" rx="${radius}" ` +
        `fill="${ColorHex[this.stickers[i]!]}" stroke="${stroke}" stroke-width="1"/>`
      )
    })

    const width = 4 * face + 3 * gap
    const height = 3 * face + 2 * gap

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
      `viewBox="0 0 ${width} ${height}">` +
      rects.join('') +
      `</svg>`
    )
  }

  /** Same as {@link renderSvg} but as a `data:` URI, ready for an `<img :src>`. */
  renderSvgDataUri(): string {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(this.renderSvg())}`
  }
}
