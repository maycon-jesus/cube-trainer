import { CubeColor, ColorHex, CubeEngine } from '../cube'

/**
 * Generic NxNxN cube engine, shared by the 3x3x3 to 7x7x7 engines.
 *
 * Supported notation (each with `'`, `2` and `2'`):
 * - face turns `R U F L D B`;
 * - wide turns `Rw` (two layers) and `3Rw` (three layers); the lowercase
 *   SiGN form `r` is an alias for `Rw`;
 * - inner slices `2R` (only the second layer from R) and ranges like `2-3Rw`
 *   (layers 2 to 3 from R);
 * - on odd cubes, the middle slices `M` (like L), `E` (like D) and `S`
 *   (like F);
 * - rotations `x y z`.
 *
 * The state is modelled geometrically: every sticker has a 3D position on the
 * cube `[-N/2, N/2]³` (x right, y up, z front) and a move rotates every
 * sticker within the selected layers. Permutations are derived from those
 * positions (and cached per size), so there are no hand-written move tables.
 */

type Vec3 = [number, number, number]

export const FACES = ['U', 'L', 'F', 'R', 'B', 'D'] as const
export type FaceName = (typeof FACES)[number]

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
 * Maps a point of a face to 2D net coordinates `[u, v]`, as seen from outside
 * the face (v grows downwards): U with back on top, D with front on top, side
 * faces upright.
 */
const FACE_PROJECTION: Record<FaceName, (p: Vec3) => [number, number]> = {
  U: ([x, , z]) => [x, z],
  L: ([, y, z]) => [z, -y],
  F: ([x, y]) => [x, -y],
  R: ([, y, z]) => [-z, -y],
  B: ([x, y]) => [-x, -y],
  D: ([x, , z]) => [x, -z],
}

/** Rotations follow the usual convention: x like R, y like U, z like F. */
const ROTATION_FACE: Record<string, FaceName> = { x: 'R', y: 'U', z: 'F' }

/** Middle slices on odd cubes: M like L, E like D, S like F. */
const SLICE_FACE: Record<string, FaceName> = { M: 'L', E: 'D', S: 'F' }

/** Clockwise seen from outside the face is a negative right-hand angle. */
const QUARTER = -Math.PI / 2

interface Sticker {
  face: FaceName
  position: Vec3
  /** Cell of the sticker in its face's NxN grid. */
  col: number
  row: number
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

const keyOf = (p: Vec3) => p.map((c) => Math.round(c * 10)).join(',')

/** Rotates `p` by `angle` radians around the unit vector `axis` (right-hand rule). */
function rotateVec(p: Vec3, axis: Vec3, angle: number): Vec3 {
  const [kx, ky, kz] = axis
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const d = dot(axis, p)
  const cross: Vec3 = [ky * p[2] - kz * p[1], kz * p[0] - kx * p[2], kx * p[1] - ky * p[0]]
  return [0, 1, 2].map((i) => p[i]! * cos + cross[i]! * sin + axis[i]! * d * (1 - cos)) as Vec3
}

/** Sticker layout and move permutations of one cube size. */
class Geometry {
  readonly half: number
  /**
   * Stickers grouped by face (in {@link FACES} order), each face in
   * row-major reading order of the net.
   */
  readonly stickers: Sticker[]
  private readonly stickerAt: Map<string, number>
  private readonly permutations = new Map<string, number[]>()

  constructor(readonly size: number) {
    this.half = size / 2
    const offsets = Array.from({ length: size }, (_, i) => i - this.half + 0.5)
    const toCell = (c: number) => Math.round(c + this.half - 0.5)

    this.stickers = FACES.flatMap((face) => {
      const n = FACE_NORMAL[face]
      // Two unit axes spanning the face plane.
      const axes = ([0, 1, 2] as const).filter((i) => n[i] === 0)
      const stickers: Sticker[] = []
      for (const a of offsets) {
        for (const b of offsets) {
          const position = n.map((c) => c * this.half) as Vec3
          position[axes[0]!] = a
          position[axes[1]!] = b
          const [u, v] = FACE_PROJECTION[face](position)
          stickers.push({ face, position, col: toCell(u), row: toCell(v) })
        }
      }
      return stickers.sort((s, t) => s.row - t.row || s.col - t.col)
    })
    this.stickerAt = new Map(this.stickers.map((s, i) => [keyOf(s.position), i]))
  }

  /**
   * Layer (1 = outermost) a point belongs to, counted from the face with
   * normal `normal`. Stickers on that face are layer 1, on the opposite face
   * layer N.
   */
  private layerOf(p: Vec3, normal: Vec3): number {
    const layer = Math.floor(this.half - dot(p, normal)) + 1
    return Math.min(Math.max(layer, 1), this.size)
  }

  /**
   * Permutation for a clockwise quarter turn of layers `from..to`
   * (inclusive) seen from `face`: `perm[dst] = src`.
   */
  permutation(face: FaceName, from: number, to: number): number[] {
    const key = `${face}${from}-${to}`
    const cached = this.permutations.get(key)
    if (cached) return cached

    const normal = FACE_NORMAL[face]
    const perm = this.stickers.map((_, i) => i)
    this.stickers.forEach((sticker, src) => {
      const layer = this.layerOf(sticker.position, normal)
      if (layer < from || layer > to) return
      const dst = this.stickerAt.get(keyOf(rotateVec(sticker.position, normal, QUARTER)))
      if (dst === undefined) {
        throw new Error(`${this.size}x${this.size}x${this.size}: rotation does not map stickers onto stickers`)
      }
      perm[dst] = src
    })
    this.permutations.set(key, perm)
    return perm
  }
}

const GEOMETRIES = new Map<number, Geometry>()

function geometryFor(size: number): Geometry {
  let geometry = GEOMETRIES.get(size)
  if (!geometry) {
    geometry = new Geometry(size)
    GEOMETRIES.set(size, geometry)
  }
  return geometry
}

/**
 * Groups: 1 = rotation, 2 = middle slice, 3 = layer prefix (`3` or `2-3`),
 * 4 = face, 5 = `w`, 6 = SiGN lowercase face, 7 = suffix.
 */
const MOVE_PATTERN = /^(?:([xyz])|([MES])|(\d+(?:-\d+)?)?(?:([RUFLDB])(w)?|([rufldb])))(2'?|')?$/

interface ParsedMove {
  face: FaceName
  from: number
  to: number
  /** Clockwise quarter turns, 1..3. */
  times: number
}

function parseMove(move: string, size: number): ParsedMove {
  const match = MOVE_PATTERN.exec(move.trim())
  if (!match) {
    throw new Error('invalid move: ' + move)
  }

  const [, rotation, slice, prefix, upper, wide, lower, suffix = ''] = match
  let times = suffix.startsWith('2') ? 2 : 1
  if (suffix.endsWith("'")) {
    times = 4 - times
  }

  if (rotation) {
    return { face: ROTATION_FACE[rotation]!, from: 1, to: size, times }
  }

  if (slice) {
    if (size % 2 === 0) throw new Error('invalid move: ' + move)
    const middle = (size + 1) / 2
    return { face: SLICE_FACE[slice]!, from: middle, to: middle, times }
  }

  const face = (upper ?? lower!.toUpperCase()) as FaceName
  const isWide = Boolean(wide || lower)

  let from = 1
  let to = 1
  if (prefix?.includes('-')) {
    // `2-3Rw`: explicit layer range, only meaningful for wide moves.
    if (!isWide) throw new Error('invalid move: ' + move)
    ;[from, to] = prefix.split('-').map(Number) as [number, number]
  } else if (prefix) {
    const n = Number(prefix)
    if (isWide) {
      to = n // `3Rw`: outer n layers
    } else {
      from = to = n // `2R`: only layer n
    }
  } else if (isWide) {
    to = 2 // `Rw` / `r`: two layers
  }

  if (from < 1 || to > size || from > to) {
    throw new Error('invalid move: ' + move)
  }

  return { face, from, to, times }
}

/** Net layout in face units: [column, row] for each face. */
const NET_LAYOUT: Record<FaceName, [number, number]> = {
  U: [1, 0],
  L: [0, 1],
  F: [1, 1],
  R: [2, 1],
  B: [3, 1],
  D: [1, 2],
}

export class NxNEngine extends CubeEngine {
  protected readonly geometry: Geometry
  /** Color of each sticker, grouped by face in {@link FACES} order, row-major. */
  stickers: CubeColor[]

  constructor(readonly size: number) {
    super()
    this.geometry = geometryFor(size)
    this.stickers = this.geometry.stickers.map((s) => FACE_COLOR[s.face])
  }

  applyMove(move: string): void {
    const { face, from, to, times } = parseMove(move, this.size)
    const perm = this.geometry.permutation(face, from, to)
    for (let t = 0; t < times; t++) {
      this.stickers = perm.map((src) => this.stickers[src]!)
    }
  }

  applyMoves(moves: string[]): void {
    for (const move of moves) {
      this.applyMove(move)
    }
  }

  /** Colors of one face, row-major in net reading order. */
  faceColors(face: FaceName): CubeColor[] {
    const perFace = this.size * this.size
    const f = FACES.indexOf(face)
    return this.stickers.slice(f * perFace, (f + 1) * perFace)
  }

  /** Whether every face shows a single color. */
  isSolved(): boolean {
    return FACES.every((face) => {
      const colors = this.faceColors(face)
      return colors.every((c) => c === colors[0])
    })
  }

  /**
   * Renders the unfolded net (U on top, L F R B in the middle row, D at the
   * bottom). Every size has the same overall dimensions.
   */
  renderSvg(): string {
    const faceGap = 2
    const face = 52 // side length of one face
    const gap = this.size <= 4 ? 2 : 1 // between stickers
    const sticker = (face - gap * (this.size - 1)) / this.size
    const stroke = '#00000073'
    const radius = this.size <= 3 ? 2 : 1

    const rects = this.geometry.stickers.map((s, i) => {
      const [fcol, frow] = NET_LAYOUT[s.face]
      const x = fcol * (face + faceGap) + s.col * (sticker + gap)
      const y = frow * (face + faceGap) + s.row * (sticker + gap)
      return (
        `<rect x="${x}" y="${y}" width="${sticker}" height="${sticker}" rx="${radius}" ` +
        `fill="${ColorHex[this.stickers[i]!]}" stroke="${stroke}" stroke-width="${this.size <= 4 ? 1 : 0.5}"/>`
      )
    })

    const width = 4 * face + 3 * faceGap
    const height = 3 * face + 2 * faceGap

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
