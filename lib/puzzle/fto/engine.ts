import { CubeEngine } from '../cube'

/**
 * FTO (Face-Turning Octahedron) engine.
 *
 * Moves turn one of the 8 faces (`U`, `F`, `R`, `L`, `B`, `BR`, `BL`, `D`)
 * by 120°, clockwise seen from that face (counterclockwise with `'`; `2` is
 * accepted as a synonym of `'`).
 *
 * Orientation: U is the face on top and D the one on the bottom. F, BR and BL
 * form the upper ring (edge-adjacent to U) and R, B and L the lower ring
 * (edge-adjacent to D), with F in front, R at the front-right and L at the
 * front-left. Opposite pairs: U-D, F-B, R-BL, L-BR.
 *
 * The state is modelled geometrically, like the pyraminx and megaminx
 * engines: the octahedron has inradius 1 (x right, y up, z front), every
 * sticker gets a 3D position (the centroid of its triangle) and a move rotates
 * every sticker on the turning side of the cut plane `n · p = 1/3`. The
 * permutation for each move is computed once from those positions.
 */

type Vec3 = [number, number, number]
type Vec2 = [number, number]

const FACES = ['U', 'F', 'BR', 'BL', 'R', 'B', 'L', 'D'] as const
type FaceName = (typeof FACES)[number]

const FACE_COLOR: Record<FaceName, string> = {
  U: '#ffffff',
  F: '#dd0000',
  BR: '#8a1aff',
  BL: '#ff8800',
  R: '#1155ff',
  B: '#ffcc00',
  L: '#008800',
  D: '#999999',
}

const RING_Y = 1 / 3
const RING_R = (2 * Math.SQRT2) / 3
const ringNormal = (azimuthDeg: number, y: number): Vec3 => {
  const a = (azimuthDeg * Math.PI) / 180
  return [RING_R * Math.sin(a), y, RING_R * Math.cos(a)]
}

/** Unit face normals; azimuth 0° is the front, 90° the right. */
const FACE_NORMAL: Record<FaceName, Vec3> = {
  U: [0, 1, 0],
  F: ringNormal(0, RING_Y),
  BR: ringNormal(120, RING_Y),
  BL: ringNormal(240, RING_Y),
  R: ringNormal(60, -RING_Y),
  B: ringNormal(180, -RING_Y),
  L: ringNormal(300, -RING_Y),
  D: [0, -1, 0],
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

const keyOf = (p: Vec3) => p.map((c) => Math.round(c * 1000)).join(',')

/**
 * The 6 vertices. Two faces that only share a vertex have normals at
 * dot -1/3, and that vertex is 1.5 times the sum of their normals.
 */
const VERTICES: Vec3[] = (() => {
  const found = new Map<string, Vec3>()
  for (const a of FACES) {
    for (const b of FACES) {
      if (Math.abs(dot(FACE_NORMAL[a], FACE_NORMAL[b]) + 1 / 3) < 1e-6) {
        const v = scale(add(FACE_NORMAL[a], FACE_NORMAL[b]), 1.5)
        found.set(keyOf(v), v)
      }
    }
  }
  return [...found.values()]
})()

/** Vertex indices of each face, counterclockwise seen from outside. */
const FACE_VERTICES = Object.fromEntries(
  FACES.map((face) => {
    const n = FACE_NORMAL[face]
    const e1: Vec3 = face === 'U' || face === 'D' ? [0, 0, 1] : [0, 1, 0]
    const e2 = cross(n, e1)
    const angle = (v: number) => Math.atan2(dot(VERTICES[v]!, e2), dot(VERTICES[v]!, e1))
    const vertices = VERTICES.map((_, i) => i).filter((i) => Math.abs(dot(VERTICES[i]!, n) - 1) < 1e-6)
    return [face, vertices.sort((a, b) => angle(a) - angle(b))]
  }),
) as Record<FaceName, [number, number, number]>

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
  const vertices = FACE_VERTICES[face].map((v) => VERTICES[v]!)
  const stickers: Sticker[] = []
  const push = (corners: [Bary, Bary, Bary]) => {
    const centroid = [0, 1, 2].map((k) => (corners[0][k]! + corners[1][k]! + corners[2][k]!) / 3) as Bary
    stickers.push({ face, position: interpolate(vertices, centroid), corners })
  }
  for (let i = 0; i <= 2; i++) {
    for (let j = 0; i + j <= 2; j++) {
      const k = 2 - i - j
      push([
        [(i + 1) / 3, j / 3, k / 3],
        [i / 3, (j + 1) / 3, k / 3],
        [i / 3, j / 3, (k + 1) / 3],
      ])
    }
  }
  for (let i = 0; i <= 1; i++) {
    for (let j = 0; i + j <= 1; j++) {
      const k = 1 - i - j
      push([
        [i / 3, (j + 1) / 3, (k + 1) / 3],
        [(i + 1) / 3, j / 3, (k + 1) / 3],
        [(i + 1) / 3, (j + 1) / 3, k / 3],
      ])
    }
  }
  return stickers
})

const STICKER_AT = new Map(STICKERS.map((s, i) => [keyOf(s.position), i]))

/** Rotates `p` by `angle` radians around the unit vector `axis` (right-hand rule). */
function rotateVec(p: Vec3, axis: Vec3, angle: number): Vec3 {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const d = dot(axis, p)
  const c = cross(axis, p)
  return [0, 1, 2].map((i) => p[i]! * cos + c[i]! * sin + axis[i]! * d * (1 - cos)) as Vec3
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
      throw new Error('fto: rotation does not map stickers onto stickers')
    }
    perm[dst] = src
  })
  return perm
}

/**
 * Along a face normal the puzzle spans from -1 to 1 in three equal layers;
 * a face turn moves everything above 1/3. Clockwise seen from the face is a
 * negative right-hand angle.
 */
const LAYER_CUT = 1 / 3
const MOVES = Object.fromEntries(
  FACES.map((face) => {
    const n = FACE_NORMAL[face]
    return [face, buildPermutation(n, (-2 * Math.PI) / 3, (p) => dot(p, n) > LAYER_CUT)]
  }),
) as Record<FaceName, number[]>

const MOVE_PATTERN = /^(BR|BL|U|F|R|L|B|D)(2'|2|')?$/

// ---------------------------------------------------------------------------
// Net layout
// ---------------------------------------------------------------------------

/**
 * Two big triangles, like the usual FTO scramble image: F surrounded by U, L
 * and R on the left, seen from the front, and B surrounded by BR, BL and D on
 * the right, seen from the back. Inside each triangle the faces are unfolded
 * over their shared edges, so neighboring stickers line up. Each face maps
 * vertex index -> 2D point (unit edge, y down).
 */
const NET: Record<FaceName, Map<number, Vec2>> = (() => {
  const net = {} as Record<FaceName, Map<number, Vec2>>
  const circumradius = 1 / Math.sqrt(3)

  /** Places `face` seen from outside, `right` pointing right and +y up. */
  const place = (face: FaceName, right: Vec3) => {
    const n = FACE_NORMAL[face]
    const up = cross(n, right)
    net[face] = new Map(
      FACE_VERTICES[face].map((v) => {
        const d = add(VERTICES[v]!, scale(n, -1))
        const a = Math.atan2(dot(d, up), dot(d, right))
        return [v, [Math.cos(a) * circumradius, -Math.sin(a) * circumradius] as Vec2]
      }),
    )
  }

  /** Places `face` by reflecting it over its edge with the already placed `parent`. */
  const unfold = (parent: FaceName, face: FaceName) => {
    const placed = net[parent]
    const shared = FACE_VERTICES[face].filter((v) => placed.has(v))
    if (shared.length !== 2) throw new Error(`fto: ${parent} and ${face} are not adjacent`)
    const [a, b] = shared.map((v) => placed.get(v)!) as [Vec2, Vec2]
    const [c] = [...placed.entries()].filter(([v]) => !shared.includes(v)).map(([, p]) => p) as [Vec2]
    const own = FACE_VERTICES[face].find((v) => !shared.includes(v))!
    net[face] = new Map([
      [shared[0]!, a],
      [shared[1]!, b],
      [own, [a[0] + b[0] - c[0], a[1] + b[1] - c[1]]],
    ])
  }

  const group = (center: FaceName, right: Vec3, neighbors: FaceName[]) => {
    place(center, right)
    neighbors.forEach((face) => unfold(center, face))
    return [center, ...neighbors].flatMap((face) => [...net[face].values()])
  }

  // Front: F points down, so the big triangle points up.
  const front = group('F', [1, 0, 0], ['U', 'L', 'R'])
  // Back: B points up, so the big triangle points down.
  const back = group('B', [-1, 0, 0], ['BR', 'BL', 'D'])

  // Put the back triangle's top-left corner next to the front's apex, so
  // the two triangles form a parallelogram.
  const apex = front.reduce((m, p) => (p[1] < m[1] ? p : m))
  const topLeft = back.reduce((m, p) => (p[1] < m[1] - 1e-6 || (Math.abs(p[1] - m[1]) < 1e-6 && p[0] < m[0]) ? p : m))
  const offset: Vec2 = [apex[0] - topLeft[0] + 0.15, apex[1] - topLeft[1]]
  for (const face of ['B', 'BR', 'BL', 'D'] as const) {
    net[face] = new Map([...net[face]].map(([v, [x, y]]) => [v, [x + offset[0], y + offset[1]] as Vec2]))
  }

  return net
})()

export class Engine extends CubeEngine {
  /** Color of each sticker, indexed like {@link STICKERS}. */
  stickers: string[] = STICKERS.map((s) => FACE_COLOR[s.face])

  applyMove(move: string): void {
    const match = MOVE_PATTERN.exec(move.trim())
    if (!match) {
      throw new Error('invalid move: ' + move)
    }

    const [, face, suffix = ''] = match
    // Every turn has order 3, so `2` is the same as `'`.
    const times = suffix === '' || suffix === "2'" ? 1 : 2
    const perm = MOVES[face as FaceName]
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

  /** Renders the unfolded net: the F triangle on the left and the B triangle on the right. */
  renderSvg(): string {
    const edge = 48
    const padding = 2
    const gap = 0.06 // Faces shrink towards their centers to leave a gap.
    const stroke = '#00000073'

    const polygons = STICKERS.map((sticker) => {
      const points = FACE_VERTICES[sticker.face].map((v) => NET[sticker.face].get(v)!)
      const center = interpolate(points, [1 / 3, 1 / 3, 1 / 3])
      return sticker.corners.map((w) => {
        const [x, y] = interpolate(points, w)
        return [center[0] + (x - center[0]) * (1 - gap), center[1] + (y - center[1]) * (1 - gap)] as Vec2
      })
    })

    const all = polygons.flat()
    const minX = Math.min(...all.map((p) => p[0]))
    const minY = Math.min(...all.map((p) => p[1]))
    const width = Math.ceil((Math.max(...all.map((p) => p[0])) - minX) * edge + 2 * padding)
    const height = Math.ceil((Math.max(...all.map((p) => p[1])) - minY) * edge + 2 * padding)

    const shapes = polygons.map((polygon, i) => {
      const points = polygon
        .map(([x, y]) => `${((x - minX) * edge + padding).toFixed(2)},${((y - minY) * edge + padding).toFixed(2)}`)
        .join(' ')
      return (
        `<polygon points="${points}" fill="${this.stickers[i]}" ` +
        `stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`
      )
    })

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
