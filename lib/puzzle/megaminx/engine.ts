import { CubeEngine } from '../cube'

/**
 * Megaminx engine.
 *
 * Supported moves:
 *
 * - WCA scramble (Pochmann) notation: `R++`/`R--` turn the whole puzzle
 *   except the L face layer by 144° around the DBR axis, `D++`/`D--` turn
 *   the whole puzzle except the U face layer by 144° around the D axis
 *   (`++` is clockwise seen from DBR / D, `--` counterclockwise).
 * - Face turns of any of the 12 faces (`U`, `F`, `R`, `L`, `BL`, `BR`, `D`,
 *   `DR`, `DL`, `DBR`, `DBL`, `B`) by 72°, clockwise seen from that face,
 *   with `'`, `2` and `2'` suffixes.
 *
 * The state is modelled geometrically, like the skewb and pyraminx engines:
 * the face normals are the vertices of an icosahedron (x right, y up,
 * z front), every sticker gets a 3D position derived from them, and a move
 * rotates every sticker in the turning layers. The permutation for each move
 * is computed once from those positions.
 */

type Vec3 = [number, number, number]
type Vec2 = [number, number]

const FACES = ['U', 'F', 'R', 'BR', 'BL', 'L', 'D', 'B', 'DBL', 'DL', 'DR', 'DBR'] as const
type FaceName = (typeof FACES)[number]

/** Scramble orientation: white on top, green in front (WCA/TNoodle scheme). */
const FACE_COLOR: Record<FaceName, string> = {
  U: '#ffffff',
  F: '#008800',
  R: '#dd0000',
  BR: '#1155ff',
  BL: '#ffcc00',
  L: '#8a1aff',
  D: '#999999',
  B: '#88dd00',
  DBL: '#ff8800',
  DL: '#88ddff',
  DR: '#ffffb3',
  DBR: '#ff99ff',
}

/**
 * Face normals. The upper ring sits at azimuth 0° (front), 72°, 144°... going
 * clockwise seen from above; each lower face is opposite an upper one.
 */
const RING_Y = 1 / Math.sqrt(5)
const RING_R = 2 / Math.sqrt(5)
const ringNormal = (azimuthDeg: number, y: number): Vec3 => {
  const a = (azimuthDeg * Math.PI) / 180
  return [RING_R * Math.sin(a), y, RING_R * Math.cos(a)]
}

const FACE_NORMAL: Record<FaceName, Vec3> = {
  U: [0, 1, 0],
  F: ringNormal(0, RING_Y),
  R: ringNormal(72, RING_Y),
  BR: ringNormal(144, RING_Y),
  BL: ringNormal(216, RING_Y),
  L: ringNormal(288, RING_Y),
  D: [0, -1, 0],
  B: ringNormal(180, -RING_Y),
  DBL: ringNormal(252, -RING_Y),
  DL: ringNormal(324, -RING_Y),
  DR: ringNormal(36, -RING_Y),
  DBR: ringNormal(108, -RING_Y),
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

const isAdjacent = (a: FaceName, b: FaceName) =>
  Math.abs(dot(FACE_NORMAL[a], FACE_NORMAL[b]) - RING_Y) < 1e-6

const OPPOSITE = Object.fromEntries(
  FACES.map((f) => [f, FACES.find((g) => dot(FACE_NORMAL[f], FACE_NORMAL[g]) < -0.999)!]),
) as Record<FaceName, FaceName>

/** The 20 vertices, each one shared by three mutually adjacent faces. */
const VERTICES: FaceName[][] = []
FACES.forEach((a, i) =>
  FACES.slice(i + 1).forEach((b, j) => {
    if (!isAdjacent(a, b)) return
    FACES.slice(i + j + 2).forEach((c) => {
      if (isAdjacent(a, c) && isAdjacent(b, c)) VERTICES.push([a, b, c])
    })
  }),
)

const vertexDirection = (v: FaceName[]) => v.map((f) => FACE_NORMAL[f]).reduce(add)

/** Vertex indices of each face, counterclockwise seen from outside. */
const FACE_VERTICES = Object.fromEntries(
  FACES.map((face) => {
    const n = FACE_NORMAL[face]
    const e1 = face === 'U' || face === 'D' ? ([0, 0, 1] as Vec3) : ([0, 1, 0] as Vec3)
    const e2 = cross(n, e1)
    const angle = (v: number) => {
      const d = vertexDirection(VERTICES[v]!)
      return Math.atan2(dot(d, e2), dot(d, e1))
    }
    const vertices = VERTICES.map((_, i) => i).filter((i) => VERTICES[i]!.includes(face))
    return [face, vertices.sort((a, b) => angle(a) - angle(b))]
  }),
) as Record<FaceName, number[]>

type StickerKind =
  | { type: 'center' }
  | { type: 'corner'; vertex: number }
  | { type: 'edge'; neighbor: FaceName }

interface Sticker {
  face: FaceName
  kind: StickerKind
  position: Vec3
  /** Faces touched by the piece this sticker belongs to. */
  pieceFaces: FaceName[]
}

/**
 * Each face has 11 stickers: the center, then 5 corners and 5 edges in
 * {@link FACE_VERTICES} order (edge k lies between corners k and k + 1).
 * Sticker index = face index * 11 + slot.
 */
const STICKERS: Sticker[] = FACES.flatMap((face) => {
  const n = FACE_NORMAL[face]
  const vertices = FACE_VERTICES[face]
  const stickers: Sticker[] = [{ face, kind: { type: 'center' }, position: n, pieceFaces: [face] }]
  for (const v of vertices) {
    const others = VERTICES[v]!.filter((f) => f !== face)
    stickers.push({
      face,
      kind: { type: 'corner', vertex: v },
      position: add(n, scale(add(FACE_NORMAL[others[0]!], FACE_NORMAL[others[1]!]), 0.5)),
      pieceFaces: VERTICES[v]!,
    })
  }
  vertices.forEach((v, k) => {
    const next = vertices[(k + 1) % 5]!
    const neighbor = VERTICES[v]!.find((f) => f !== face && VERTICES[next]!.includes(f))!
    stickers.push({
      face,
      kind: { type: 'edge', neighbor },
      position: add(n, scale(FACE_NORMAL[neighbor], 0.5)),
      pieceFaces: [face, neighbor],
    })
  })
  return stickers
})

const keyOf = (p: Vec3) => p.map((c) => Math.round(c * 1000)).join(',')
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
 * Builds the permutation for turning every sticker with `selects(sticker)`
 * by `angle` around `axis`: `perm[dst] = src`.
 */
function buildPermutation(axis: Vec3, angle: number, selects: (s: Sticker) => boolean): number[] {
  const perm = STICKERS.map((_, i) => i)
  STICKERS.forEach((sticker, src) => {
    if (!selects(sticker)) return
    const dst = STICKER_AT.get(keyOf(rotateVec(sticker.position, axis, angle)))
    if (dst === undefined) {
      throw new Error('megaminx: rotation does not map stickers onto stickers')
    }
    perm[dst] = src
  })
  return perm
}

/** Clockwise seen from the face is a negative right-hand angle. */
const STEP = (-2 * Math.PI) / 5

/** 72° clockwise turn of a single face layer. */
const FACE_MOVES = Object.fromEntries(
  FACES.map((face) => [
    face,
    buildPermutation(FACE_NORMAL[face], STEP, (s) => s.pieceFaces.includes(face)),
  ]),
) as Record<FaceName, number[]>

/** 72° clockwise turn of everything except the opposite face layer. */
const bigTurn = (face: FaceName) =>
  buildPermutation(FACE_NORMAL[face], STEP, (s) => !s.pieceFaces.includes(OPPOSITE[face]))

const BIG_MOVES: Record<string, number[]> = {
  R: bigTurn('DBR'),
  D: bigTurn('D'),
}

const FACE_MOVE_PATTERN = /^(DBR|DBL|DR|DL|BR|BL|U|F|R|L|D|B)(2'|2|')?$/
const BIG_MOVE_PATTERN = /^([RD])(\+\+|--)$/

// ---------------------------------------------------------------------------
// Net layout
// ---------------------------------------------------------------------------

/** Circumradius of a face in the net, in pixels. */
const NET_RADIUS = 24
/** Distance between the centers of two adjacent faces in the net. */
const NET_STEP = 2 * NET_RADIUS * Math.cos(Math.PI / 5)

const sub2 = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]]
const add2 = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]]
const scale2 = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k]
const rotate2 = ([x, y]: Vec2, angle: number): Vec2 => [
  x * Math.cos(angle) - y * Math.sin(angle),
  x * Math.sin(angle) + y * Math.cos(angle),
]

interface NetFace {
  center: Vec2
  /** 2D position of each vertex, in {@link FACE_VERTICES} order. */
  points: Vec2[]
}

/**
 * Two "flowers", like the TNoodle scramble image: U surrounded by F, R, BR,
 * BL and L on the left (F below U), and D surrounded by its neighbors on the
 * right. Faces are unfolded over their shared edges, so neighboring stickers
 * line up across the edges.
 */
const NET: Record<FaceName, NetFace> = (() => {
  const net = {} as Record<FaceName, NetFace>

  // U: seen from above with the front at the bottom, so its 2D vertices are
  // just the (x, z) of its 3D vertices.
  const uPoints = FACE_VERTICES.U.map((v) => {
    const d = vertexDirection(VERTICES[v]!)
    const len = Math.hypot(d[0], d[2])
    return [(d[0] / len) * NET_RADIUS, (d[2] / len) * NET_RADIUS] as Vec2
  })
  net.U = { center: [0, 0], points: uPoints }

  // Signed 2D angle between consecutive vertices of a face: the same for
  // every face, since the unfolding never mirrors one.
  const [p0, p1] = uPoints as [Vec2, Vec2]
  const step = Math.atan2(p1[1], p1[0]) - Math.atan2(p0[1], p0[0])
  const orientation = Math.sign(Math.sin(step)) * ((2 * Math.PI) / 5)

  /** Places `face` by unfolding it over its edge with the already placed `parent`. */
  const unfold = (parent: NetFace, parentFace: FaceName, face: FaceName, offset: Vec2 = [0, 0]): NetFace => {
    const shared = FACE_VERTICES[parentFace].filter((v) => VERTICES[v]!.includes(face))
    const pos = (v: number) => parent.points[FACE_VERTICES[parentFace].indexOf(v)]!
    const mid = scale2(add2(pos(shared[0]!), pos(shared[1]!)), 0.5)
    const center = sub2(scale2(mid, 2), parent.center)
    const anchor = shared[0]!
    const anchorIndex = FACE_VERTICES[face].indexOf(anchor)
    const points = FACE_VERTICES[face].map((_, k) =>
      add2(add2(center, rotate2(sub2(pos(anchor), center), (k - anchorIndex) * orientation)), offset),
    )
    return { center: add2(center, offset), points }
  }

  for (const face of ['F', 'R', 'BR', 'BL', 'L'] as const) {
    net[face] = unfold(net.U, 'U', face)
  }

  // D keeps the orientation it gets when unfolded through R and DR, but is
  // moved to the right of the U flower.
  const dr = unfold(net.R, 'R', 'DR')
  const d = unfold(dr, 'DR', 'D')
  net.D = unfold(dr, 'DR', 'D', sub2([3 * NET_STEP + 2 * NET_RADIUS * 0.15, 0], d.center))
  for (const face of ['DR', 'DBR', 'B', 'DBL', 'DL'] as const) {
    net[face] = unfold(net.D, 'D', face)
  }

  return net
})()

/** How far along a face edge the corner stickers reach. */
const CORNER_SIZE = 0.3

/** 2D polygon of a sticker in the net. */
function stickerPolygon(sticker: Sticker): Vec2[] {
  const { center, points } = NET[sticker.face]
  // Shrink each face a bit so the faces are visually separated.
  const p = (k: number) => {
    const point = points[((k % 5) + 5) % 5]!
    return add2(center, scale2(sub2(point, center), 0.95))
  }
  const along = (from: number, to: number) => add2(p(from), scale2(sub2(p(to), p(from)), CORNER_SIZE))
  // Inner corner of the corner sticker: completes the parallelogram.
  const inner = (k: number) => sub2(add2(along(k, k + 1), along(k, k - 1)), p(k))

  const vertices = FACE_VERTICES[sticker.face]
  switch (sticker.kind.type) {
    case 'center':
      return [0, 1, 2, 3, 4].map(inner)
    case 'corner': {
      const k = vertices.indexOf(sticker.kind.vertex)
      return [p(k), along(k, k + 1), inner(k), along(k, k - 1)]
    }
    case 'edge': {
      const neighbor = sticker.kind.neighbor
      const k = vertices.findIndex(
        (v, i) => VERTICES[v]!.includes(neighbor) && VERTICES[vertices[(i + 1) % 5]!]!.includes(neighbor),
      )
      return [along(k, k + 1), along(k + 1, k), inner(k + 1), inner(k)]
    }
  }
}

export class Engine extends CubeEngine {
  /** Color of each sticker, indexed like {@link STICKERS}. */
  stickers: string[] = STICKERS.map((s) => FACE_COLOR[s.face])

  applyMove(move: string): void {
    const trimmed = move.trim()

    const big = BIG_MOVE_PATTERN.exec(trimmed)
    if (big) {
      const [, base, suffix] = big
      // `++` is two clockwise 72° steps, `--` two counterclockwise (= three clockwise).
      this.applyPermutation(BIG_MOVES[base!]!, suffix === '++' ? 2 : 3)
      return
    }

    const match = FACE_MOVE_PATTERN.exec(trimmed)
    if (!match) {
      throw new Error('invalid move: ' + move)
    }

    const [, face, suffix = ''] = match
    // Every turn has order 5.
    let times = suffix.startsWith('2') ? 2 : 1
    if (suffix.endsWith("'")) {
      times = 5 - times
    }
    this.applyPermutation(FACE_MOVES[face as FaceName], times)
  }

  applyMoves(moves: string[]): void {
    for (const move of moves) {
      this.applyMove(move)
    }
  }

  private applyPermutation(perm: number[], times: number): void {
    for (let t = 0; t < times; t++) {
      this.stickers = perm.map((src) => this.stickers[src]!)
    }
  }

  /** Whether every face shows a single color. */
  isSolved(): boolean {
    return FACES.every((_, f) => {
      const face = this.stickers.slice(f * 11, f * 11 + 11)
      return face.every((c) => c === face[0])
    })
  }

  /** Renders the unfolded net: the U flower on the left and the D flower on the right. */
  renderSvg(): string {
    const padding = 2
    const stroke = '#00000073'

    const polygons = STICKERS.map(stickerPolygon)
    const all = polygons.flat()
    const minX = Math.min(...all.map((p) => p[0]))
    const minY = Math.min(...all.map((p) => p[1]))
    const width = Math.ceil(Math.max(...all.map((p) => p[0])) - minX + 2 * padding)
    const height = Math.ceil(Math.max(...all.map((p) => p[1])) - minY + 2 * padding)

    const shapes = polygons.map((polygon, i) => {
      const points = polygon
        .map(([x, y]) => `${(x - minX + padding).toFixed(2)},${(y - minY + padding).toFixed(2)}`)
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
