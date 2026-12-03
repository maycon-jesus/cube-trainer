import { CubeColor, ColorHex, CubeEngine } from '../cube'

/**
 * Pyraminx engine.
 *
 * Moves use the WCA notation. Each one turns around one of the four vertices
 * by 120°, clockwise as seen looking at that vertex (counterclockwise with `'`):
 *
 * - `U`, `L`, `R`, `B`: the vertex plus the layer below it (up, front-left,
 *   front-right and back vertex respectively)
 * - `u`, `l`, `r`, `b`: only the tip of that vertex
 *
 * The state is modelled geometrically, like the skewb engine: the puzzle is a
 * regular tetrahedron centered on the origin (x right, y up, z front) with
 * its vertices at distance 1, every sticker has a 3D position (the centroid
 * of its triangle) and a move rotates every sticker within the turning layers.
 * The permutation for each move is computed once from those positions.
 */

type Vec3 = [number, number, number]
type Vec2 = [number, number]

const VERTICES = ['U', 'L', 'R', 'B'] as const
type VertexName = (typeof VERTICES)[number]

const BASE_RADIUS = (2 * Math.SQRT2) / 3

/** Scramble orientation: yellow down, green front, U on top. */
const VERTEX_POSITION: Record<VertexName, Vec3> = {
  U: [0, 1, 0],
  L: [(-BASE_RADIUS * Math.sqrt(3)) / 2, -1 / 3, BASE_RADIUS / 2],
  R: [(BASE_RADIUS * Math.sqrt(3)) / 2, -1 / 3, BASE_RADIUS / 2],
  B: [0, -1 / 3, -BASE_RADIUS],
}

const FACES = ['F', 'L', 'R', 'D'] as const
type FaceName = (typeof FACES)[number]

const FACE_COLOR: Record<FaceName, CubeColor> = {
  F: CubeColor.Green,
  L: CubeColor.Red,
  R: CubeColor.Blue,
  D: CubeColor.Yellow,
}

/** The three vertices of each face. */
const FACE_VERTICES: Record<FaceName, [VertexName, VertexName, VertexName]> = {
  F: ['U', 'L', 'R'],
  L: ['U', 'B', 'L'],
  R: ['U', 'R', 'B'],
  D: ['L', 'B', 'R'],
}

/**
 * Position of each face's vertices in the unfolded net (unit edge): F points
 * up in the middle, L and R point down at its sides (unfolded over the U-L
 * and U-R edges) and D points down below it (unfolded over the L-R edge).
 */
const H = Math.sqrt(3) / 2
const NET: Record<FaceName, Record<string, Vec2>> = {
  F: { U: [1.5, 0], L: [1, H], R: [2, H] },
  L: { U: [1.5, 0], B: [0.5, 0], L: [1, H] },
  R: { U: [1.5, 0], B: [2.5, 0], R: [2, H] },
  D: { L: [1, H], R: [2, H], B: [1.5, 2 * H] },
}

/** Barycentric weights over the face's three vertices. */
type Bary = [number, number, number]

interface Sticker {
  face: FaceName
  position: Vec3
  /** Barycentric corners of the sticker's triangle. */
  corners: [Bary, Bary, Bary]
}

const interpolate = <T extends number[]>(points: T[], w: Bary): T =>
  points[0]!.map((_, i) => w.reduce((acc, wk, k) => acc + wk * points[k]![i]!, 0)) as T

/**
 * Each face is a triangle split into 9: 6 pointing like the face and 3
 * pointing the other way. Sticker index = face index * 9 + slot.
 */
const STICKERS: Sticker[] = FACES.flatMap((face) => {
  const vertices = FACE_VERTICES[face].map((v) => VERTEX_POSITION[v])
  const stickers: Sticker[] = []
  const add = (corners: [Bary, Bary, Bary]) => {
    const centroid = [0, 1, 2].map((k) => (corners[0][k]! + corners[1][k]! + corners[2][k]!) / 3) as Bary
    stickers.push({ face, position: interpolate(vertices, centroid), corners })
  }
  for (let i = 0; i <= 2; i++) {
    for (let j = 0; i + j <= 2; j++) {
      const k = 2 - i - j
      add([
        [(i + 1) / 3, j / 3, k / 3],
        [i / 3, (j + 1) / 3, k / 3],
        [i / 3, j / 3, (k + 1) / 3],
      ])
    }
  }
  for (let i = 0; i <= 1; i++) {
    for (let j = 0; i + j <= 1; j++) {
      const k = 1 - i - j
      add([
        [i / 3, (j + 1) / 3, (k + 1) / 3],
        [(i + 1) / 3, j / 3, (k + 1) / 3],
        [(i + 1) / 3, (j + 1) / 3, k / 3],
      ])
    }
  }
  return stickers
})

const keyOf = (p: Vec3) => p.map((c) => Math.round(c * 1000)).join(',')
const STICKER_AT = new Map(STICKERS.map((s, i) => [keyOf(s.position), i]))

/** Rotates `p` by `angle` radians around the unit vector `axis` (right-hand rule). */
function rotateVec(p: Vec3, axis: Vec3, angle: number): Vec3 {
  const [kx, ky, kz] = axis
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const d = kx * p[0] + ky * p[1] + kz * p[2]
  const cross: Vec3 = [ky * p[2] - kz * p[1], kz * p[0] - kx * p[2], kx * p[1] - ky * p[0]]
  return [0, 1, 2].map((i) => p[i]! * cos + cross[i]! * sin + axis[i]! * d * (1 - cos)) as Vec3
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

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
      throw new Error('pyraminx: rotation does not map stickers onto stickers')
    }
    perm[dst] = src
  })
  return perm
}

/**
 * Along a vertex axis the puzzle spans from -1/3 (opposite face) to 1 (the
 * vertex), in three equal layers: the tip is above 5/9, the tip plus the
 * middle layer above 1/9.
 */
const TIP_CUT = 5 / 9
const LAYER_CUT = 1 / 9

/** Clockwise seen from the vertex is a negative right-hand angle. */
const MOVES: Record<string, number[]> = {}
for (const vertex of VERTICES) {
  const axis = VERTEX_POSITION[vertex]
  const angle = (-2 * Math.PI) / 3
  MOVES[vertex] = buildPermutation(axis, angle, (p) => dot(p, axis) > LAYER_CUT)
  MOVES[vertex.toLowerCase()] = buildPermutation(axis, angle, (p) => dot(p, axis) > TIP_CUT)
}

const MOVE_PATTERN = /^([ULRBulrb])(2|'|2')?$/

export class Engine extends CubeEngine {
  /** Color of each sticker, indexed like {@link STICKERS}. */
  stickers: CubeColor[] = STICKERS.map((s) => FACE_COLOR[s.face])

  applyMove(move: string): void {
    const match = MOVE_PATTERN.exec(move.trim())
    if (!match) {
      throw new Error('invalid move: ' + move)
    }

    const [, base, suffix = ''] = match
    // Every turn has order 3.
    let times = suffix.startsWith('2') ? 2 : 1
    if (suffix.endsWith("'")) {
      times = 3 - times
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
      const face = this.stickers.slice(f * 9, f * 9 + 9)
      return face.every((c) => c === face[0])
    })
  }

  /**
   * Renders the unfolded net: L, F and R side by side (F pointing up) with D
   * below F.
   */
  renderSvg(): string {
    const edge = 72
    const padding = 2
    const gap = 0.06 // Faces shrink towards their centers to leave a gap.
    const stroke = '#00000073'

    const shapes: string[] = []
    STICKERS.forEach((sticker, i) => {
      const net = FACE_VERTICES[sticker.face].map((v) => NET[sticker.face][v]!)
      const center = interpolate(net, [1 / 3, 1 / 3, 1 / 3])
      const points = sticker.corners.map((w) => {
        const [x, y] = interpolate(net, w)
        const sx = center[0] + (x - center[0]) * (1 - gap) - 0.5
        const sy = center[1] + (y - center[1]) * (1 - gap)
        return `${(sx * edge + padding).toFixed(2)},${(sy * edge + padding).toFixed(2)}`
      })

      shapes.push(
        `<polygon points="${points.join(' ')}" fill="${ColorHex[this.stickers[i]!]}" ` +
        `stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`,
      )
    })

    const width = Math.ceil(2 * edge + 2 * padding)
    const height = Math.ceil(2 * H * edge + 2 * padding)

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
