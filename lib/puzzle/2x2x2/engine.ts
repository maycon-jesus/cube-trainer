import { NxNEngine } from '../nxnxn/engine'

/**
 * 2x2x2 engine. See {@link NxNEngine} for the supported notation; on a
 * 2x2x2, wide moves like `Rw` turn the whole puzzle.
 */
export class Engine extends NxNEngine {
  constructor() {
    super(2)
  }
}
