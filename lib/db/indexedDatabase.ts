import { uuidv7 } from "../uuid/v7"

export interface IndexDefinition {
    name: string
    keyPath: string | string[]
    options?: IDBIndexParameters
}

export interface DatabaseOptions {
    version?: number
    indexes?: IndexDefinition[]
    upgradeTransactions?: Record<number, (store: IDBObjectStore) => void>
    journaling?: boolean
}

export type StoredItemPreset<T> = T & { id: string }

export type TypedCursor<T> = Omit<IDBCursorWithValue, 'value'> & { readonly value: T }
type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type JournalEntryType = 'add' | 'update' | 'delete'

export type JournalEntry<KeyType extends IDBValidKey = string> = {
    id: string
    type: JournalEntryType
    targetId: KeyType
    createdAt: number
}

export type JournalExportEntry<StoredItem extends StoredItemPreset<object> = any, KeyType extends IDBValidKey = string> =
    JournalEntry<KeyType> & { targetContent?: StoredItem }

type JournalWriter<KeyType extends IDBValidKey> = (type: JournalEntryType, targetIds: KeyType[]) => void

export const JOURNAL_STORE = '__journal'

export class IndexedDatabase<StoredItem extends StoredItemPreset<object>, KeyType extends IDBValidKey = string> {
    private dbPromise: Promise<IDBDatabase> | null = null
    private version: number
    private indexes: IndexDefinition[]
    private upgradeTransactions: Record<number, (store: IDBObjectStore) => void>
    private journaling: boolean

    constructor(private name: string, options: DatabaseOptions) {
        this.version = options.version ?? 1
        this.indexes = options.indexes ?? []
        this.upgradeTransactions = options.upgradeTransactions ?? {}
        this.journaling = options.journaling ?? true
    }

    static get supported(): boolean {
        return typeof indexedDB !== 'undefined'
    }

    private open(): Promise<IDBDatabase> {
        if (this.dbPromise) return this.dbPromise

        this.dbPromise = new Promise((resolve, reject) => {
            if (!IndexedDatabase.supported) {
                reject(new Error('IndexedDB is not available in this environment'))
                return
            }

            const req = indexedDB.open(this.name, this.version)
            req.onupgradeneeded = (ev) => {
                const db = req.result
                const store = db.objectStoreNames.contains(this.name)
                    ? req.transaction!.objectStore(this.name)
                    : db.createObjectStore(this.name, {
                        autoIncrement: false,
                        keyPath: "id"
                    })

                if (!db.objectStoreNames.contains(JOURNAL_STORE)) {
                    const journal = db.createObjectStore(JOURNAL_STORE, { keyPath: 'id' })
                    journal.createIndex('targetId', 'targetId', { unique: false })
                }

                const wanted = new Set(this.indexes.map((index) => index.name))
                for (const name of Array.from(store.indexNames)) {
                    if (!wanted.has(name)) store.deleteIndex(name)
                }

                for (const index of this.indexes) {
                    if (store.indexNames.contains(index.name)) store.deleteIndex(index.name)
                    store.createIndex(index.name, index.keyPath, index.options)
                }

                for (let i = ev.oldVersion + 1; i <= this.version; i++) {
                    this.upgradeTransactions[i]?.(store)
                }
            }
            req.onsuccess = () => resolve(req.result)
            req.onerror = () => reject(req.error)
        })

        return this.dbPromise
    }

    /**
     * Runs `fn` in a single transaction. For `readwrite`, `log` writes journal entries
     * into the same transaction, so data and journal commit (or abort) together.
     */
    protected async tx<R>(
        mode: IDBTransactionMode,
        fn: (store: IDBObjectStore, log: JournalWriter<KeyType>) => Promise<R>,
    ): Promise<R> {
        const withJournal = mode === 'readwrite' && this.journaling
        const stores = withJournal ? [this.name, JOURNAL_STORE] : [this.name]

        return this.runTransaction(stores, mode, (transaction) => {
            const log: JournalWriter<KeyType> = (type, targetIds) => {
                if (!withJournal) return
                const journal = transaction.objectStore(JOURNAL_STORE)
                const createdAt = Date.now()
                for (const targetId of targetIds) {
                    const entry: JournalEntry<KeyType> = { id: uuidv7(), type, targetId, createdAt }
                    journal.add(entry)
                }
            }
            return fn(transaction.objectStore(this.name), log)
        })
    }

    /** Opens a transaction over `stores`, runs `fn` and resolves only after the commit. */
    private async runTransaction<R>(
        stores: string[],
        mode: IDBTransactionMode,
        fn: (transaction: IDBTransaction) => Promise<R>,
    ): Promise<R> {
        const db = await this.open()
        const transaction = db.transaction(stores, mode)
        const done = new Promise<void>((resolve, reject) => {
            transaction.oncomplete = () => resolve()
            transaction.onabort = () => reject(transaction.error ?? new Error('Transaction aborted'))
        })
        done.catch(() => { })

        try {
            const result = await fn(transaction)
            await done
            return result
        } catch (err) {
            try { transaction.abort() } catch { }
            throw err
        }
    }

    protected waitDbRequest<R>(req: IDBRequest<R>): Promise<R> {
        return new Promise((resolve, reject) => {
            req.onsuccess = () => resolve(req.result)
            req.onerror = () => reject(req.error)
        })
    }

    protected iterateDbRequest<C extends IDBCursor = TypedCursor<StoredItem>>(
        req: IDBRequest<IDBCursorWithValue | null> | IDBRequest<IDBCursor | null>,
        onSuccess: (cursor: C) => boolean,
    ): Promise<void> {
        return new Promise((resolve, reject) => {
            req.onsuccess = () => {
                try {
                    if (!req.result) return resolve()
                    if (onSuccess(req.result as C)) resolve()
                } catch (err) {
                    reject(err)
                }
            }
            req.onerror = () => reject(req.error)
        })
    }

    public async count(query?: IDBValidKey | IDBKeyRange | undefined): Promise<number> {
        return this.tx('readonly', async (store) => {
            return await this.waitDbRequest(store.count(query))
        })
    }

    public async countByIndex(indexName: string, query?: IDBValidKey | IDBKeyRange | undefined): Promise<number> {
        return this.tx('readonly', async (store) => {
            return await this.waitDbRequest(store.index(indexName).count(query))
        })
    }

    public async get(id: IDBValidKey | IDBKeyRange): Promise<StoredItem | undefined> {
        return this.tx("readonly", async (store) => {
            return await this.waitDbRequest(store.get(id))
        })
    }

    public async getAll(queryOrOptions?: IDBValidKey | IDBKeyRange | null | undefined, count?: number): Promise<StoredItem[]> {
        return this.tx('readonly', (s) => this.waitDbRequest(s.getAll(queryOrOptions, count)))
    }

    public async getAllByIndex(indexName: string, queryOrOptions?: IDBValidKey | IDBKeyRange | null | undefined, count?: number): Promise<StoredItem[]> {
        return this.tx('readonly', (s) => this.waitDbRequest(s.index(indexName).getAll(queryOrOptions, count)))
    }

    public async getAllKeys(queryOrOptions?: IDBValidKey | IDBKeyRange | null, count?: number): Promise<KeyType[]> {
        const keys = await this.tx('readonly', (s) => this.waitDbRequest(s.getAllKeys(queryOrOptions, count)))
        return keys as KeyType[]
    }

    public async getEntries(query: IDBValidKey | IDBKeyRange | null | undefined, direction: IDBCursorDirection = 'next', size: number = -1, filter?: (val: StoredItem) => boolean): Promise<StoredItem[]> {
        return this.tx("readonly", async (store) => {
            const cursorReq = store.openCursor(query, direction)
            const results: StoredItem[] = []
            await this.iterateDbRequest(cursorReq, (result) => {
                if (!filter || filter(result.value)) {
                    results.push(result.value)
                }

                if (size >= 0 && results.length >= size) {
                    return true
                }

                result.continue()
                return false
            })
            return results
        })
    }

    public async countEntries(indexName: string | null, query: IDBValidKey | IDBKeyRange | null | undefined, filter?: (val: StoredItem) => boolean): Promise<number> {
        return this.tx("readonly", async (store) => {
            const source = indexName ? store.index(indexName) : store
            const cursorReq = source.openCursor(query)
            let count = 0
            await this.iterateDbRequest(cursorReq, (result) => {
                if (!filter || filter(result.value)) count++
                result.continue()
                return false
            })
            return count
        })
    }

    public async getEntriesByIndex(indexName: string, query: IDBValidKey | IDBKeyRange | null | undefined, direction: IDBCursorDirection = 'next', size: number = -1, filter?: (val: StoredItem) => boolean): Promise<StoredItem[]> {
        return this.tx("readonly", async (store) => {
            const cursorReq = store.index(indexName).openCursor(query, direction)
            const results: StoredItem[] = []
            await this.iterateDbRequest(cursorReq, (result) => {
                if (!filter || filter(result.value)) {
                    results.push(result.value)
                }

                if (size >= 0 && results.length >= size) {
                    return true
                }

                result.continue()
                return false
            })
            return results
        })
    }

    private withId(value: PartialBy<StoredItem, "id">): StoredItem {
        if (value.id) return value as StoredItem
        return { ...value, id: uuidv7() } as StoredItem
    }

    public async add(value: PartialBy<StoredItem, "id">): Promise<KeyType> {
        const valueWithId = this.withId(value)
        return this.tx('readwrite', async (s, log) => {
            const key = await this.waitDbRequest(s.add(valueWithId)) as KeyType
            log('add', [key])
            return key
        })
    }

    public async bulkAdd(values: PartialBy<StoredItem, "id">[]): Promise<KeyType[]> {
        return this.tx("readwrite", async (store, log) => {
            const keys = await Promise.all(values.map(v => this.waitDbRequest(store.add(this.withId(v))))) as KeyType[]
            log('add', keys)
            return keys
        })
    }

    /** Upsert: journals `add` when the key did not exist, `update` otherwise. */
    public async put(value: StoredItem): Promise<KeyType> {
        const [key] = await this.bulkPut([value])
        return key!
    }

    public async bulkPut(values: StoredItem[]): Promise<KeyType[]> {
        return this.tx("readwrite", async (store, log) => {
            const existing = await Promise.all(values.map(v => this.waitDbRequest(store.getKey(v.id))))
            const keys = await Promise.all(values.map(v => this.waitDbRequest(store.put(v)))) as KeyType[]
            log('add', keys.filter((_, i) => existing[i] === undefined))
            log('update', keys.filter((_, i) => existing[i] !== undefined))
            return keys
        })
    }

    public async delete(id: IDBValidKey | IDBKeyRange): Promise<void> {
        await this.tx('readwrite', async (s, log) => {
            const ids = await this.waitDbRequest(s.getAllKeys(id)) as KeyType[]
            await this.waitDbRequest(s.delete(id))
            log('delete', ids)
        })
    }

    public async deleteByIndex(indexName: string, query: IDBValidKey | IDBKeyRange): Promise<void> {
        await this.tx("readwrite", async (s, log) => {
            const ids: KeyType[] = []
            const req = s.index(indexName).openKeyCursor(query)
            await this.iterateDbRequest<IDBCursor>(req, (result) => {
                s.delete(result.primaryKey)
                ids.push(result.primaryKey as KeyType)
                result.continue()
                return false
            })
            log('delete', ids)
        })
    }

    public async bulkDelete(ids: KeyType[]): Promise<void> {
        await this.tx("readwrite", async (store, log) => {
            for (const id of ids) {
                store.delete(id)
            }
            log('delete', ids)
        })
    }

    /**
     * Removes every item, journaling one `delete` per id (never a "clear" entry):
     * when syncing, other devices must delete only the items that existed here,
     * not wipe their own local data.
     */
    public async clear(): Promise<void> {
        await this.tx('readwrite', async (s, log) => {
            const ids = await this.waitDbRequest(s.getAllKeys()) as KeyType[]
            await this.waitDbRequest(s.clear())
            log('delete', ids)
        })
    }

    public async close(): Promise<void> {
        if (!this.dbPromise) return
        const db = await this.dbPromise
        db.close()
        this.dbPromise = null
    }

    async deleteDB(): Promise<void> {
        if (!IndexedDatabase.supported) {
            throw new Error('IndexedDB is not available in this environment')
        }
        await this.close()
        await this.waitDbRequest(indexedDB.deleteDatabase(this.name))
        return
    }

    // journal
    public async hasJournalEntry(id: string) {
        return this.runTransaction([JOURNAL_STORE], "readonly", async (tx) => {
            const entry = await this.waitDbRequest(tx.objectStore(JOURNAL_STORE).get(id))
            return !!entry
        })
    }

    public async countJournal(afterId?: string | null): Promise<number> {
        const range = afterId ? IDBKeyRange.lowerBound(afterId, true) : undefined
        return this.runTransaction([JOURNAL_STORE], 'readonly', (tx) =>
            this.waitDbRequest(tx.objectStore(JOURNAL_STORE).count(range)))
    }

    public async getJournal(afterId?: string, limit?: number): Promise<JournalEntry<KeyType>[]> {
        const range = afterId ? IDBKeyRange.lowerBound(afterId, true) : null
        return this.runTransaction([JOURNAL_STORE], 'readonly', (t) =>
            this.waitDbRequest(t.objectStore(JOURNAL_STORE).getAll(range, limit)))
    }

    /** True when the journal holds a `delete` for `targetId` (its tombstone). */
    private async hasDeleteEntry(byTarget: IDBIndex, targetId: KeyType): Promise<boolean> {
        let found = false
        await this.iterateDbRequest<TypedCursor<JournalEntry<KeyType>>>(
            byTarget.openCursor(IDBKeyRange.only(targetId)),
            (cursor) => {
                if (cursor.value.type === 'delete') {
                    found = true
                    return true
                }
                cursor.continue()
                return false
            },
        )
        return found
    }

    public async compactJournal(): Promise<number> {
        // 'update' and 'delete' keep their newest entry; 'add' keeps its oldest.
        const keepNewestTypes: ReadonlySet<JournalEntryType> = new Set(['update', 'delete'])

        return this.runTransaction([JOURNAL_STORE], 'readwrite', async (t) => {
            const journal = t.objectStore(JOURNAL_STORE)
            const req = journal.index('targetId').openCursor(null, 'prev')
            let currentTarget: IDBValidKey | undefined
            let seen = new Set<JournalEntryType>()
            let keptAddId: IDBValidKey | undefined
            let removed = 0

            await this.iterateDbRequest<TypedCursor<JournalEntry<KeyType>>>(req, (cursor) => {
                const { targetId, type } = cursor.value
                if (currentTarget === undefined || indexedDB.cmp(currentTarget, targetId) !== 0) {
                    currentTarget = targetId
                    seen = new Set()
                    keptAddId = undefined
                }

                if (type === 'add') {
                    if (keptAddId !== undefined) {
                        journal.delete(keptAddId)
                        removed++
                    }
                    keptAddId = cursor.primaryKey
                } else if (keepNewestTypes.has(type)) {
                    if (seen.has(type)) {
                        cursor.delete()
                        removed++
                    } else {
                        seen.add(type)
                    }
                }

                cursor.continue()
                return false
            })
            return removed
        })
    }

    public async purgeDeletedJournal(): Promise<number> {
        const purged = await this.runTransaction([JOURNAL_STORE, this.name], 'readwrite', async (t) => {
            const journal = t.objectStore(JOURNAL_STORE)
            const byTarget = journal.index('targetId')
            const store = t.objectStore(this.name)

            const deletedTargets: KeyType[] = []
            await this.iterateDbRequest<TypedCursor<JournalEntry<KeyType>>>(byTarget.openCursor(), (cursor) => {
                const { targetId, type } = cursor.value
                const last = deletedTargets[deletedTargets.length - 1]
                const isNewTarget = last === undefined || indexedDB.cmp(last, targetId) !== 0
                if (type === 'delete' && isNewTarget) deletedTargets.push(targetId)
                cursor.continue()
                return false
            })

            let removed = 0
            for (const targetId of deletedTargets) {
                if (await this.waitDbRequest(store.getKey(targetId)) !== undefined) continue
                const keys = await this.waitDbRequest(byTarget.getAllKeys(IDBKeyRange.only(targetId)))
                for (const key of keys) journal.delete(key)
                removed += keys.length
            }
            return removed
        })

        return purged + await this.compactJournal()
    }

    // export

    async exportJournalEach(afterId: string | null, batchSize = 1000, onBatch: (rows: JournalExportEntry<StoredItem, KeyType>[]) => Promise<void>): Promise<void> {
        let range = afterId ? IDBKeyRange.lowerBound(afterId, true) : null

        for (; ;) {
            const rows = await this.runTransaction([JOURNAL_STORE, this.name], 'readonly', async (t) => {
                const allJournalEntries: JournalEntry<KeyType>[] = await this.waitDbRequest(t.objectStore(JOURNAL_STORE).getAll(range, batchSize))
                const store = t.objectStore(this.name)
                const entries = await Promise.all(allJournalEntries.map(async (j) => {
                    const item: StoredItem | undefined = await this.waitDbRequest(store.get(j.targetId))
                    return {
                        ...j,
                        targetContent: item
                    }
                }))
                return entries
            })
            if (rows.length === 0) break
            await onBatch(rows)
            if (rows.length < batchSize) break
            range = IDBKeyRange.lowerBound(rows[rows.length - 1].id, true)
        }
    }

    async importJournalEach(rows: JournalExportEntry<StoredItem, KeyType>[]): Promise<void> {
        if (rows.length === 0) return

        await this.runTransaction([this.name, JOURNAL_STORE], 'readwrite', async (t) => {
            const store = t.objectStore(this.name)
            const journal = t.objectStore(JOURNAL_STORE)
            const byTarget = journal.index('targetId')

            for (const { targetContent, ...entry } of rows) {
                if (await this.waitDbRequest(journal.getKey(entry.id)) !== undefined) continue

                if (entry.type === 'delete') {
                    await this.waitDbRequest(store.delete(entry.targetId))
                } else if (targetContent && !(await this.hasDeleteEntry(byTarget, entry.targetId))) {
                    const latest = await this.waitDbRequest(byTarget.openKeyCursor(IDBKeyRange.only(entry.targetId), 'prev'))
                    const isNewest = !latest || (latest.primaryKey as string) < entry.id
                    if (isNewest) await this.waitDbRequest(store.put(targetContent))
                }

                await this.waitDbRequest(journal.add(entry))
            }
        })
    }
}
