import { CubeColor, ColorHex, CubeEngine } from '../cube'

/**
 * Square-1 engine.
 *
 * Moves use the WCA notation: `(x,y)` turns the top layer `x` 30° units
 * clockwise (seen from the top) and the bottom layer `y` units clockwise
 * (seen from the bottom); `/` turns the right half of the puzzle 180°.
 *
 * Both layers are arrays of 12 slots indexed clockwise as seen from the
 * top, slot `i` starting `i * 30°` after the slice line. Each slot holds a
 * piece id; corners occupy two consecutive slots with the same id.
 *
 * Geometry: angles are measured clockwise from the back of the puzzle, as
 * seen from the top. The slice line runs from {@link SLICE_ANGLE} (back,
 * just right of the back edge) to `SLICE_ANGLE + 180°` (front, just left of
 * the front edge), so in the solved state a corner comes right after the
 * slice line on both layers.
 */

type PieceKind = 'edge' | 'corner'

interface Sq1Piece {
  kind: PieceKind
  /** Color of the sticker facing up (top layer) or down (bottom layer). */
  face: CubeColor
  /** Side stickers, clockwise as seen looking at `face` from outside. */
  sides: CubeColor[]
}

export type Sq1Layer = number[]

const SLICE_ANGLE = 15
const SLOTS = 12

/** Square-1 color scheme: yellow on top, red in front. */
const FACE_COLOR = {
  U: CubeColor.Yellow,
  D: CubeColor.White,
  F: CubeColor.Red,
  R: CubeColor.Green,
  B: CubeColor.Orange,
  L: CubeColor.Blue,
} as const

const { U, D, F, R, B, L } = FACE_COLOR

// Ids 0-7 start on the top layer, 8-15 on the bottom.
const PIECES: Sq1Piece[] = [
  { kind: 'corner', face: U, sides: [B, R] },
  { kind: 'edge', face: U, sides: [R] },
  { kind: 'corner', face: U, sides: [R, F] },
  { kind: 'edge', face: U, sides: [F] },
  { kind: 'corner', face: U, sides: [F, L] },
  { kind: 'edge', face: U, sides: [L] },
  { kind: 'corner', face: U, sides: [L, B] },
  { kind: 'edge', face: U, sides: [B] },
  // Seen from below, clockwise order is mirrored relative to the top.
  { kind: 'corner', face: D, sides: [R, B] },
  { kind: 'edge', face: D, sides: [R] },
  { kind: 'corner', face: D, sides: [F, R] },
  { kind: 'edge', face: D, sides: [F] },
  { kind: 'corner', face: D, sides: [L, F] },
  { kind: 'edge', face: D, sides: [L] },
  { kind: 'corner', face: D, sides: [B, L] },
  { kind: 'edge', face: D, sides: [B] },
]

function solvedLayer(offset: number): Sq1Layer {
  const layer: Sq1Layer = []
  for (let i = 0; i < 4; i++) {
    const corner = offset + i * 2
    layer.push(corner, corner, corner + 1)
  }
  return layer
}

/** Rotates a layer `amount` slots towards higher indices (clockwise from the top). */
function rotate(layer: Sq1Layer, amount: number): Sq1Layer {
  return layer.map((_, i) => layer[(((i - amount) % SLOTS) + SLOTS) % SLOTS]!)
}

/** A slice is possible only when no corner crosses the slice line. */
function canSlice(layer: Sq1Layer): boolean {
  return layer[SLOTS - 1] !== layer[0] && layer[5] !== layer[6]
}

const MOVE_TOKEN = /\((-?\d+),(-?\d+)\)|\//y

interface Sq1State {
  top: Sq1Layer
  bottom: Sq1Layer
  middleSquare: boolean
}

export class Engine extends CubeEngine {
  top: Sq1Layer = solvedLayer(0)
  bottom: Sq1Layer = solvedLayer(8)
  /** Whether the middle layer is a square (`false` after an odd number of slices). */
  middleSquare = true

  /** Applies a turn `(x,y)` to a state, returning the new state. */
  private static turn(state: Sq1State, x: number, y: number): Sq1State {
    return {
      ...state,
      top: rotate(state.top, x),
      // Clockwise seen from the bottom is counterclockwise seen from the top.
      bottom: rotate(state.bottom, -y),
    }
  }

  /** Applies `/` to a state, returning the new state. Throws if it's blocked. */
  private static slice(state: Sq1State): Sq1State {
    if (!canSlice(state.top) || !canSlice(state.bottom)) {
      throw new Error('invalid move: "/" is blocked by a corner crossing the slice line')
    }

    const top = [...state.top]
    const bottom = [...state.bottom]
    // The right half (slots 0..5) turns 180° around the axis perpendicular
    // to the slice plane: top slot i <-> bottom slot 5 - i.
    for (let i = 0; i < 6; i++) {
      top[i] = state.bottom[5 - i]!
      bottom[5 - i] = state.top[i]!
    }
    return { top, bottom, middleSquare: !state.middleSquare }
  }

  /** Whether `(x,y)/` can be applied to the current state. */
  canTurnAndSlice(x: number, y: number): boolean {
    const next = Engine.turn(this.state(), x, y)
    return canSlice(next.top) && canSlice(next.bottom)
  }

  private state(): Sq1State {
    return { top: this.top, bottom: this.bottom, middleSquare: this.middleSquare }
  }

  /**
   * Applies one or more Square-1 steps, e.g. `/`, `(1,0)`, `(1,0)/` or
   * `(3,-1)/ (2,0)/`. The whole input is validated before the state changes,
   * so an illegal move leaves the puzzle untouched.
   */
  applyMove(move: string): void {
    const input = move.replace(/\s+/g, '')
    if (input.length === 0) {
      throw new Error('invalid move: empty string')
    }

    let state = this.state()
    MOVE_TOKEN.lastIndex = 0
    while (MOVE_TOKEN.lastIndex < input.length) {
      const start = MOVE_TOKEN.lastIndex
      const match = MOVE_TOKEN.exec(input)
      if (!match) {
        throw new Error(`invalid move: ${move} (at "${input.slice(start)}")`)
      }

      state = match[0] === '/'
        ? Engine.slice(state)
        : Engine.turn(state, Number(match[1]), Number(match[2]))
    }

    this.top = state.top
    this.bottom = state.bottom
    this.middleSquare = state.middleSquare
  }

  /**
   * Moves are joined before parsing, so tokens split on whitespace
   * (`"(1,"`, `"0)/"`) still work.
   */
  applyMoves(moves: string[]): void {
    const joined = moves.join('')
    if (joined.trim().length > 0) {
      this.applyMove(joined)
    }
  }

  /**
   * Renders the top layer (seen from the top, front down) and the bottom
   * layer (seen from below, front up), matching csTimer's
   * Square-1 drawing, plus a front view
   * of the middle layer. The dashed line marks the slice.
   */
  renderSvg(): string {
    const size = 40 // half side of a layer's square
    const band = 7 // depth of the side stickers
    const gap = 12
    const stroke = '#00000073'
    const tan15 = Math.tan((15 * Math.PI) / 180)
    const edgeR = size / Math.cos((15 * Math.PI) / 180)
    const outer = (size + band) / size

    // Farthest a rotated corner tip can reach from the layer center.
    const radius = Math.ceil((size + band) * Math.SQRT2) + 1
    const layerBox = radius * 2
    const middleH = 14

    const width = layerBox * 2 + gap
    const height = layerBox + gap + middleH + 2

    const shapes: string[] = []
    const fmt = (n: number) => Number(n.toFixed(2))
    const poly = (pts: [number, number][], color: CubeColor) => {
      shapes.push(
        `<polygon points="${pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ')}" ` +
        `fill="${ColorHex[color]}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`,
      )
    }

    const drawLayer = (layer: Sq1Layer, cx: number, cy: number, fromBelow: boolean, rotation = 0) => {
      // Angle clockwise from up, in degrees, at distance r from the center.
      const at = (angle: number, r: number): [number, number] => {
        const rad = ((angle + rotation) * Math.PI) / 180
        return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)]
      }
      const scale = ([x, y]: [number, number]): [number, number] =>
        [cx + (x - cx) * outer, cy + (y - cy) * outer]

      for (let slot = 0; slot < SLOTS; slot++) {
        const id = layer[slot]!
        // Draw each piece once, from the first slot it occupies.
        if (layer[(slot + SLOTS - 1) % SLOTS] === id) continue

        const piece = PIECES[id]!
        const span = piece.kind === 'corner' ? 60 : 30
        const topDown = SLICE_ANGLE + slot * 30
        // Seen from below the view is mirrored, so clockwise order flips.
        const start = fromBelow ? -(topDown + span) : topDown
        const center: [number, number] = [cx, cy]

        if (piece.kind === 'edge') {
          const a = at(start, edgeR)
          const b = at(start + 30, edgeR)
          poly([center, a, b], piece.face)
          poly([a, b, scale(b), scale(a)], piece.sides[0]!)
        } else {
          const a = at(start, edgeR)
          const tip = at(start + 30, size * Math.SQRT2)
          const c = at(start + 60, edgeR)
          poly([center, a, tip, c], piece.face)
          poly([a, tip, scale(tip), scale(a)], piece.sides[0]!)
          poly([tip, c, scale(c), scale(tip)], piece.sides[1]!)
        }
      }

      const slice = fromBelow ? -SLICE_ANGLE : SLICE_ANGLE
      const [x1, y1] = at(slice, radius - 1)
      const [x2, y2] = at(slice + 180, radius - 1)
      shapes.push(
        `<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" ` +
        `stroke="#ff00ff" stroke-width="1.5" stroke-dasharray="4 3"/>`,
      )
    }

    // Both layers are oriented to match csTimer's Square-1 drawing.
    drawLayer(this.top, radius, radius, false)
    drawLayer(this.bottom, radius * 3 + gap, radius, true, 180)

    // Middle layer, seen from the front: the slice crosses the front face
    // left of center, so the left piece is the thin one. After an odd number
    // of slices the right piece shows its back sticker and is thin too.
    const thin = size * (1 - tan15)
    const thick = size * (1 + tan15)
    const right = this.middleSquare ? thick : thin
    const my = layerBox + gap
    const mx = width / 2 - (thin + right) / 2
    const rect = (x: number, w: number, color: CubeColor) =>
      shapes.push(
        `<rect x="${fmt(x)}" y="${my}" width="${fmt(w)}" height="${middleH}" rx="2" ` +
        `fill="${ColorHex[color]}" stroke="${stroke}" stroke-width="1"/>`,
      )
    rect(mx, thin, F)
    rect(mx + thin, right, this.middleSquare ? F : B)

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
