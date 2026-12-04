import { configDb, useConfigStore } from "./db/config"
import { sessionsDb, useSessionsStore } from "./db/sessions"
import { solvesDb, useSolvesStore } from "./db/solves"
import { trainingPlaylistsDb, useTrainingPlaylistsStore } from "./db/trainingPlaylists"
import type { IndexedDatabase, JournalExportEntry } from "~~/lib/db/indexedDatabase"

function downloadFile(content: BlobPart[], filename: string, mimeType = 'text/plain') {
    const blob = new Blob(content, { type: mimeType });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();

    URL.revokeObjectURL(url);
}

const databases: Record<string, IndexedDatabase<any>> = {
    sessions: sessionsDb,
    solves: solvesDb,
    trainingPlaylists: trainingPlaylistsDb,
    config: configDb,
}

export type DatabaseName = 'sessions' | 'solves' | 'trainingPlaylists' | 'config'

export const DATABASE_NAMES = Object.keys(databases) as DatabaseName[]

export function isDatabaseName(name: string): name is DatabaseName {
    return Object.hasOwn(databases, name)
}

export class InvalidBackupFileError extends Error {
    constructor() {
        super('Invalid backup file')
        this.name = 'InvalidBackupFileError'
    }
}

const EXPORT_HEADER = '#cube-trainer-export'
const EXPORT_FORMAT_VERSION = 2
const IMPORT_BATCH_SIZE = 1000
const EXPORT_BATCH_SIZE = 1000

function sectionHeader(id: string): string {
    return `===${id}===`
}

function parseSectionHeader(line: string): string | null {
    const match = line.match(/^===(.+)===$/)
    return match ? match[1]! : null
}

function isJournalExportEntry(value: unknown): value is JournalExportEntry {
    if (!value || typeof value !== 'object') return false
    const entry = value as Partial<JournalExportEntry>
    return typeof entry.id === 'string'
        && (entry.type === 'add' || entry.type === 'update' || entry.type === 'delete')
        && entry.targetId !== undefined
        && typeof entry.createdAt === 'number'
}

// Minimal File System Access API typing (Chromium-only) to stream straight to disk.
interface FileSystemWritable {
    write(chunk: string): Promise<void>
    close(): Promise<void>
    abort(): Promise<void>
}
type ShowSaveFilePicker = (options?: {
    suggestedName?: string
    types?: { description?: string, accept: Record<string, string[]> }[]
}) => Promise<{ createWritable(): Promise<FileSystemWritable> }>

function getSaveFilePicker(): ShowSaveFilePicker | null {
    if (typeof window === 'undefined') return null
    const picker = (window as unknown as { showSaveFilePicker?: ShowSaveFilePicker }).showSaveFilePicker
    return typeof picker === 'function' ? picker : null
}

type ProgressCallback = (done: number, total: number) => void

export const useMigrationStore = defineStore('migration', () => {
    // In-memory stores that mirror the databases; reloaded after data is merged in.
    const modules = [
        useSessionsStore(),
        useSolvesStore(),
        useTrainingPlaylistsStore(),
        useConfigStore(),
    ]

    async function load() {
        for (const module of modules) {
            await module.load()
        }
    }

    async function reset() {
        for (const module of modules) {
            await module.reset()
        }
    }

    async function resetAndLoad() {
        await reset()
        await load()
    }

    // ---- Journal primitives (shared by file export/import and P2P sync) ----

    function countJournal(name: DatabaseName, afterId: string | null = null): Promise<number> {
        return databases[name]!.countJournal(afterId)
    }

    function exportJournalEach(
        name: DatabaseName,
        onBatch: (rows: JournalExportEntry[]) => Promise<void>,
        options: { afterId?: string | null, batchSize?: number } = {},
    ): Promise<void> {
        return databases[name]!.exportJournalEach(options.afterId ?? null, options.batchSize ?? EXPORT_BATCH_SIZE, onBatch)
    }

    /** Merges journal entries into a database. Entries already present are skipped. */
    function importJournal(name: DatabaseName, rows: JournalExportEntry[]): Promise<void> {
        return databases[name]!.importJournalEach(rows)
    }

    /** Drops duplicate journal entries in every database (see `IndexedDatabase.compactJournal`). */
    async function compactJournals(): Promise<number> {
        let removed = 0
        for (const name of DATABASE_NAMES) removed += await databases[name]!.compactJournal()
        return removed
    }

    async function cleanJournals(): Promise<number> {
        let removed = 0
        for (const name of DATABASE_NAMES) removed += await databases[name]!.purgeDeletedJournal()
        return removed
    }

    // ---- File export ----

    // Writes the export line by line: header with format version and row total, then a
    // ===<database>=== marker per database followed by its journal entries.
    async function writeExport(
        write: (chunk: string) => Promise<void>,
        batchSize: number,
        onProgress?: ProgressCallback,
    ): Promise<void> {
        let total = 0
        for (const name of DATABASE_NAMES) total += await countJournal(name)

        let exported = 0
        await write(`${EXPORT_HEADER} v=${EXPORT_FORMAT_VERSION} total=${total}\n`)
        for (const name of DATABASE_NAMES) {
            await write(`${sectionHeader(name)}\n`)
            await exportJournalEach(name, async (rows) => {
                let chunk = ''
                for (const row of rows) chunk += `${JSON.stringify(row)}\n`
                await write(chunk)
                exported += rows.length
                onProgress?.(exported, total)
            }, { batchSize })
        }
    }

    /** Resolves `true` when the file was written, `false` when the user cancelled the save dialog. */
    async function exportAll(
        filename = 'cube-trainer-export',
        options: { batchSize?: number, onProgress?: ProgressCallback } = {},
    ): Promise<boolean> {
        const { batchSize = EXPORT_BATCH_SIZE, onProgress } = options
        const safeFilename = filename.trim().replace(/\.txt$/i, '') || 'cube-trainer-export'
        const downloadName = `${safeFilename}.txt`

        // Chromium: stream straight to disk, so big exports never sit in memory.
        const picker = getSaveFilePicker()
        if (picker) {
            let handle: Awaited<ReturnType<ShowSaveFilePicker>> | null = null
            try {
                handle = await picker({
                    suggestedName: downloadName,
                    types: [{ description: 'Cube Trainer backup', accept: { 'text/plain': ['.txt'] } }],
                })
            } catch (err) {
                // User cancelled the save dialog.
                if ((err as DOMException)?.name === 'AbortError') return false
                console.error(err) // otherwise fall back to the Blob download
            }

            if (handle) {
                const writable = await handle.createWritable()
                try {
                    await writeExport((chunk) => writable.write(chunk), batchSize, onProgress)
                    await writable.close()
                    return true
                } catch (err) {
                    console.error(err)
                    await writable.abort().catch(() => { })
                    // fall through to the Blob download below
                }
            }
        }

        // Fallback (Firefox/Safari): build the file from Blob parts and download it.
        const parts: BlobPart[] = []
        await writeExport((chunk) => {
            parts.push(chunk)
            return Promise.resolve()
        }, batchSize, onProgress)
        downloadFile(parts, downloadName, 'text/plain')
        return true
    }

    // ---- File import ----
    async function importAll(
        file: File,
        options: { onProgress?: ProgressCallback } = {},
    ): Promise<void> {
        const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader()
        await importStreamed(reader, options.onProgress)
        await load()
    }

    async function importStreamed(
        reader: ReadableStreamDefaultReader<string>,
        onProgress?: ProgressCallback,
    ): Promise<void> {
        let current: DatabaseName | null = null
        let batch: JournalExportEntry[] = []
        let buffer = ''
        let done = false
        let imported = 0
        let total = 0 // parsed from the export header
        let headerSeen = false

        const flush = async () => {
            if (current && batch.length) {
                await importJournal(current, batch)
                imported += batch.length
                onProgress?.(imported, total)
            }
            batch = []
        }

        const handleLine = async (raw: string) => {
            const line = raw.trim()
            if (!headerSeen) {
                if (!line) return
                // The first non-empty line must be a header in the current format.
                if (!line.startsWith(EXPORT_HEADER)) throw new InvalidBackupFileError()
                const version = line.match(/\bv=(\d+)/)
                if (!version || Number(version[1]) !== EXPORT_FORMAT_VERSION) throw new InvalidBackupFileError()
                const match = line.match(/\btotal=(\d+)/)
                if (match) total = Number(match[1])
                headerSeen = true
                return
            }
            if (!line || line.startsWith('#')) return

            const sectionId = parseSectionHeader(line)
            if (sectionId !== null) {
                await flush()
                current = isDatabaseName(sectionId) ? sectionId : null
                return
            }

            if (!current) return
            let entry: unknown
            try {
                entry = JSON.parse(line)
            } catch {
                throw new InvalidBackupFileError()
            }
            if (!isJournalExportEntry(entry)) throw new InvalidBackupFileError()
            batch.push(entry)
            if (batch.length >= IMPORT_BATCH_SIZE) await flush()
        }

        while (!done) {
            const { done: readerDone, value } = await reader.read()
            done = readerDone
            if (value) buffer += value

            let newlineIndex: number
            while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
                const line = buffer.slice(0, newlineIndex)
                buffer = buffer.slice(newlineIndex + 1)
                await handleLine(line)
            }
        }
        // Last line if it has no trailing newline.
        if (buffer) await handleLine(buffer)
        if (!headerSeen) throw new InvalidBackupFileError()
        await flush()
    }

    return {
        load, reset, resetAndLoad,
        countJournal, exportJournalEach, importJournal, compactJournals, cleanJournals,
        exportAll, importAll,
    }
})
