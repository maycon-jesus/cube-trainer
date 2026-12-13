<template>
  <!--
    Modules come from named slots (selector, scramble, timer, preview, stats, solves) and are placed
    according to the user's saved layout. Below lg everything is one column in the flat order
    (columns are `contents` and each module gets a CSS `order`); from lg up there are two columns.
  -->
  <div>
    <ClientOnly>
      <Teleport defer to="#navbar-actions">
        <UTooltip :text="t('settings')">
          <UButton icon="i-mdi-cog-outline" color="neutral" variant="ghost" size="sm" :aria-label="t('settings')"
            @click="settingsOpen = true" />
        </UTooltip>
        <UTooltip :text="editing ? t('done') : t('customize')">
          <UButton :icon="editing ? 'i-mdi-check' : 'i-mdi-view-dashboard-edit-outline'"
            :color="editing ? 'primary' : 'neutral'" :variant="editing ? 'soft' : 'ghost'" size="sm"
            :aria-label="editing ? t('done') : t('customize')" :aria-pressed="editing" @click="editing = !editing" />
        </UTooltip>
      </Teleport>
      <TimerGeneralSettings v-model:open="settingsOpen" />
    </ClientOnly>

    <div v-if="editing"
      class="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 p-3">
      <UIcon name="i-mdi-view-dashboard-edit-outline" class="size-5 shrink-0 text-primary" />
      <div class="min-w-0 flex-1">
        <p class="text-sm font-semibold text-highlighted">{{ t('title') }}</p>
        <p class="text-xs text-muted">{{ isLg ? t('hintDesktop') : t('hintMobile') }}</p>
      </div>
      <UButton class="hidden lg:inline-flex" :icon="layout.sidebar === 'left' ? 'i-mdi-dock-left' : 'i-mdi-dock-right'"
        :label="layout.sidebar === 'left' ? t('sidebarLeft') : t('sidebarRight')" color="neutral" variant="outline"
        size="sm" @click="update((l) => { l.sidebar = l.sidebar === 'left' ? 'right' : 'left' })" />
      <UButton icon="i-mdi-restore" :label="t('restore')" color="neutral" variant="ghost" size="sm"
        @click="configStore.resetTimerLayout()" />
      <UButton icon="i-mdi-check" :label="t('done')" size="sm" @click="editing = false" />
    </div>

    <div class="flex flex-col gap-4 lg:flex-row lg:items-start"
      :class="{ 'lg:flex-row-reverse': layout.sidebar === 'right' }">
      <div v-for="column in COLUMNS" :key="column" class="contents lg:flex lg:flex-col lg:gap-4"
        :class="columnClass(column)">
        <TimerGeneralLayoutModule v-for="item in columnModules(column)" :key="item.id" :style="{ order: item.order }"
          :editing="editing" :label="t(`modules.${item.id}`)" :icon="TIMER_MODULE_META[item.id].icon"
          :hidden="item.hidden" :hideable="TIMER_MODULE_META[item.id].hideable"
          :can-move-up="neighbor(item.id, -1) !== -1" :can-move-down="neighbor(item.id, 1) !== -1"
          :draggable="isLg" :dragging="draggingId === item.id"
          :drop-indicator="dropTarget?.id === item.id ? dropTarget.position : null" @move="move(item.id, $event)"
          @switch-column="update((l) => { find(l, item.id).column = item.column === 'side' ? 'main' : 'side' })"
          @toggle-hidden="update((l) => { find(l, item.id).hidden = !item.hidden })"
          @dragstart="draggingId = item.id" @dragend="clearDrag" @dragover="onModuleDragOver($event, item.id)"
          @drop="onDrop">
          <template v-if="item.id === 'solves' || item.id === 'preview'" #options>
            <UPopover>
              <UTooltip :text="t('options.title')">
                <UButton icon="i-mdi-cog-outline" color="neutral" variant="ghost" size="xs"
                  :aria-label="t('options.title')" />
              </UTooltip>
              <template #content>
                <div class="flex w-56 flex-col gap-3 p-3">
                  <UFormField v-if="item.id === 'solves'" :label="t('options.solvesCount')">
                    <USelect :items="[...TIMER_SOLVES_COUNTS]" :model-value="layout.options.solvesCount" class="w-full"
                      @update:model-value="(v) => update((l) => { l.options.solvesCount = Number(v) })" />
                  </UFormField>
                  <UFormField v-else :label="t('options.previewSize')">
                    <USelect :items="previewSizeItems" :model-value="layout.options.previewSize" class="w-full"
                      @update:model-value="(v) => update((l) => { l.options.previewSize = v as TimerPreviewSize })" />
                  </UFormField>
                </div>
              </template>
            </UPopover>
          </template>

          <slot :name="item.id" :options="layout.options" :editing="editing" />
        </TimerGeneralLayoutModule>

        <div v-if="editing && isLg" :style="{ order: layout.modules.length }"
          class="hidden h-16 items-center justify-center rounded-xl border-2 border-dashed text-sm text-muted transition lg:flex"
          :class="dropColumn === column ? 'border-primary bg-primary/5 text-primary' : 'border-default'"
          @dragover="onColumnDragOver($event, column)" @drop="onDrop">
          {{ t('dropHere') }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import {
  TIMER_MODULE_META, TIMER_PREVIEW_SIZES, TIMER_SOLVES_COUNTS,
  type TimerLayout, type TimerModuleColumn, type TimerModuleConfig, type TimerModuleId, type TimerPreviewSize,
} from '~/utils/timerLayout'

type SlotProps = { options: TimerLayout['options'], editing: boolean }

defineSlots<{ [K in TimerModuleId]?: (props: SlotProps) => unknown }>()

const COLUMNS: TimerModuleColumn[] = ['side', 'main']

const { t } = useI18n()
const slots = useSlots()
const configStore = useConfigStore()

const layout = computed(() => configStore.timerLayout)
const editing = ref(false)
const settingsOpen = ref(false)

const previewSizeItems = computed(() =>
  TIMER_PREVIEW_SIZES.map((value) => ({ value, label: t(`options.sizes.${value}`) })),
)

// --- Breakpoint -------------------------------------------------------------
// Two columns (and drag & drop) only from lg up; below that the arrows walk the single column.
const isLg = ref(false)
let mediaQuery: MediaQueryList | null = null
const onMediaChange = (event: MediaQueryListEvent) => (isLg.value = event.matches)

onMounted(() => {
  mediaQuery = window.matchMedia('(min-width: 1024px)')
  isLg.value = mediaQuery.matches
  mediaQuery.addEventListener('change', onMediaChange)
  window.addEventListener('keydown', onKeyDown)
})
onBeforeUnmount(() => {
  mediaQuery?.removeEventListener('change', onMediaChange)
  window.removeEventListener('keydown', onKeyDown)
})

function onKeyDown(event: KeyboardEvent) {
  if (editing.value && event.key === 'Escape') editing.value = false
}

// --- Rendering ----------------------------------------------------------------
// Plain functions (not computed): slot presence isn't reactive, so it's re-read on every render.

/** Whether the page provides the module right now (e.g. no preview for puzzles without an engine). */
function provided(id: TimerModuleId) {
  return !!slots[id]
}

function shown(item: TimerModuleConfig) {
  return provided(item.id) && (editing.value || !item.hidden)
}

function columnModules(column: TimerModuleColumn) {
  return layout.value.modules
    .map((item, order) => ({ ...item, order }))
    .filter((item) => item.column === column && shown(item))
}

function columnClass(column: TimerModuleColumn) {
  if (editing.value) return column === 'side' ? 'lg:w-1/3 lg:shrink-0 2xl:w-1/4' : 'lg:min-w-0 lg:flex-1'
  // An empty column collapses and the other one takes the whole width.
  if (!columnModules(column).length) return 'lg:hidden'
  const otherEmpty = !columnModules(column === 'side' ? 'main' : 'side').length
  return column === 'side' && !otherEmpty ? 'lg:w-1/3 lg:shrink-0 2xl:w-1/4' : 'lg:min-w-0 lg:flex-1'
}

// --- Editing ------------------------------------------------------------------
function find(target: TimerLayout, id: TimerModuleId) {
  return target.modules.find((item) => item.id === id)!
}

function update(mutate: (target: TimerLayout) => void) {
  const next: TimerLayout = JSON.parse(JSON.stringify(layout.value))
  mutate(next)
  configStore.setTimerLayout(next)
}

/** Index of the nearest module the given one can swap with (same column on lg), or -1. */
function neighbor(id: TimerModuleId, offset: -1 | 1) {
  const modules = layout.value.modules
  const index = modules.findIndex((item) => item.id === id)
  const column = modules[index]?.column
  for (let j = index + offset; j >= 0 && j < modules.length; j += offset) {
    const candidate = modules[j]!
    if (shown(candidate) && (!isLg.value || candidate.column === column)) return j
  }
  return -1
}

function move(id: TimerModuleId, offset: -1 | 1) {
  const target = neighbor(id, offset)
  if (target === -1) return
  update((l) => {
    const index = l.modules.findIndex((item) => item.id === id)
    ;[l.modules[index], l.modules[target]] = [l.modules[target]!, l.modules[index]!]
  })
}

// --- Drag & drop (lg only) ----------------------------------------------------
const draggingId = ref<TimerModuleId | null>(null)
const dropTarget = ref<{ id: TimerModuleId, position: 'before' | 'after' } | null>(null)
const dropColumn = ref<TimerModuleColumn | null>(null)

function clearDrag() {
  draggingId.value = null
  dropTarget.value = null
  dropColumn.value = null
}

function onModuleDragOver(event: DragEvent, id: TimerModuleId) {
  if (!draggingId.value) return
  event.preventDefault()
  dropColumn.value = null
  if (id === draggingId.value) {
    dropTarget.value = null
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  dropTarget.value = { id, position: event.clientY < rect.top + rect.height / 2 ? 'before' : 'after' }
}

function onColumnDragOver(event: DragEvent, column: TimerModuleColumn) {
  if (!draggingId.value) return
  event.preventDefault()
  dropTarget.value = null
  dropColumn.value = column
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  const id = draggingId.value
  const anchor = dropTarget.value
  const column = dropColumn.value
  clearDrag()
  if (!id || (!anchor && !column)) return

  update((l) => {
    const from = l.modules.findIndex((item) => item.id === id)
    const [item] = l.modules.splice(from, 1)
    if (!item) return
    let to: number
    if (anchor) {
      const anchorIndex = l.modules.findIndex((it) => it.id === anchor.id)
      item.column = l.modules[anchorIndex]!.column
      to = anchor.position === 'before' ? anchorIndex : anchorIndex + 1
    } else {
      // Dropped on a column's end zone: right after that column's last module.
      item.column = column!
      to = l.modules.findLastIndex((it) => it.column === column) + 1 || l.modules.length
    }
    l.modules.splice(to, 0, item)
  })
}
</script>

<i18n src="./Layout.i18n.json"></i18n>
