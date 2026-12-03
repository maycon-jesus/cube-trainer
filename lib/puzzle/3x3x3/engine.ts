import { NxNEngine, type FaceName } from '../nxnxn/engine'
import { FaceIndex, type PieceColor } from './faces'

const FACE_BY_INDEX: FaceName[] = []
for (const name of ['L', 'U', 'F', 'D', 'R', 'B'] as const) {
  FACE_BY_INDEX[FaceIndex[name]] = name
}

/** 3x3x3 engine. See {@link NxNEngine} for the supported notation. */
export class Engine extends NxNEngine {
  constructor() {
    super(3)
  }

  /**
   * The six faces indexed by {@link FaceIndex}, nine stickers each in reading
   * order. This is the format the Kociemba solver consumes.
   */
  get faces(): { pieces: PieceColor[] }[] {
    return FACE_BY_INDEX.map((face) => ({ pieces: this.faceColors(face) as number[] as PieceColor[] }))
  }
}
