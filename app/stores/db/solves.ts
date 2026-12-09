import { defineStore } from 'pinia'
import { IndexedDatabase, type StoredItemPreset } from '~~/lib/db/indexedDatabase'

export type Penalty = 'none' | '+2' | 'dnf'
export type Type = 'normal' | 'training'

export type SolvesFilter = {
  type?: Type
  sessionId?: string
  puzzleId?: string
  trainingAlgorithmId?: string
  trainingAlgorithmIds?: string[]
}

export type Solve = StoredItemPreset<{
  ms: number
  scramble: string
  penalty: Penalty
  createdAt: number
  puzzleId: string
  type: Type
  sessionId: string
  trainingAlgorithmId?: string
}>

const db = new IndexedDatabase<Solve>('solves', {
  indexes: [
    { name: 'sessionId', keyPath: 'sessionId' },
    { name: 'trainingAlgorithmId', keyPath: 'trainingAlgorithmId' },
    { name: 'puzzleId', keyPath: 'puzzleId' },
    { name: 'type', keyPath: 'type' },
  ],
})

export const useSolvesStore = defineStore('solves', () => {
  async function add(solve: Omit<Solve, 'id'>): Promise<string> {
    const id = await db.add(solve)
    return id
  }

  async function update(solve: Solve): Promise<void> {
    await db.put(solve)
  }

  async function remove(id: string): Promise<void> {
    await db.delete(id)
  }

  async function removeBySessionId(sessionId: string): Promise<void> {
    const all = await db.getAllByIndex('sessionId', sessionId)
    await db.bulkDelete(all.map((it) => it.id))
  }

  async function clear(): Promise<void> {
    await db.clear()
  }

  async function load() { }

  async function reset() {
    await db.deleteDB()
  }

  function matchesFilter(filter: SolvesFilter) {
    return (solve: Solve) => {
      if (filter.type && (solve.type ?? 'normal') !== filter.type) return false
      if (filter.sessionId && solve.sessionId !== filter.sessionId) return false
      if (filter.puzzleId && solve.puzzleId !== filter.puzzleId) return false
      if (filter.trainingAlgorithmId && solve.trainingAlgorithmId !== filter.trainingAlgorithmId) return false
      if (filter.trainingAlgorithmIds && (!solve.trainingAlgorithmId || !filter.trainingAlgorithmIds.includes(solve.trainingAlgorithmId))) return false
      return true
    }
  }

  function getEntriesWithFilter(filter: SolvesFilter, direction: IDBCursorDirection, size: number): Promise<Solve[]> {
    const predicate = matchesFilter(filter)
    const index = (['trainingAlgorithmId', 'sessionId', 'puzzleId'] as const).find((key) => filter[key])
    if (index) return db.getEntriesByIndex(index, filter[index], direction, size, predicate)
    // Training solves are usually a small share of the store: walk only them.
    // (Not for 'normal': legacy solves without `type` are missing from that index.)
    if (filter.type === 'training') return db.getEntriesByIndex('type', 'training', direction, size, predicate)
    return db.getEntries(null, direction, size, predicate)
  }

  async function getAllWithFilter(filter: SolvesFilter & {
    pageSize: number
    page: number
  }): Promise<Solve[]> {
    const offset = (filter.page - 1) * filter.pageSize
    const entries = await getEntriesWithFilter(filter, 'prev', offset + filter.pageSize)
    return entries.slice(offset)
  }

  async function countWithFilter(filter: SolvesFilter): Promise<number> {
    const active = (Object.keys(filter) as (keyof SolvesFilter)[]).filter((key) => filter[key] !== undefined)
    if (active.length === 0) return db.count()
    if (active.length === 1) {
      const key = active[0]!
      if (key === 'sessionId' || key === 'puzzleId' || key === 'trainingAlgorithmId') {
        return db.countByIndex(key, filter[key] as string)
      }
      if (key === 'type') {
        const training = await db.countByIndex('type', 'training')
        return filter.type === 'training' ? training : (await db.count()) - training
      }
    }
    const predicate = matchesFilter(filter)
    const index = (['trainingAlgorithmId', 'sessionId', 'puzzleId'] as const).find((key) => filter[key])
    return db.countEntries(index ?? null, index ? filter[index] : null, predicate)
  }

  async function getBySessionId(sessionId: string, size: number): Promise<Solve[]> {
    return db.getEntriesByIndex('sessionId', sessionId, 'prev', size)
  }

  async function countBySessionId(sessionId: string): Promise<number> {
    return db.countByIndex('sessionId', sessionId)
  }

  async function changeSessionId(oldSessionId: string, newSessionId: string): Promise<void> {
    const moved = (await db.getAllByIndex('sessionId', oldSessionId))
      .map((solve) => ({ ...solve, sessionId: newSessionId }))
    await db.bulkPut(moved)
  }

  return {
    add, update, remove, clear, removeBySessionId, reset, load, getBySessionId, countBySessionId, getAllWithFilter, countWithFilter, changeSessionId,
  }
})

export { db as solvesDb }
