<template>
  <CustomCard :title="t('title')">
    <template #title-append>
      <div class="flex items-center gap-1">
        <UTooltip v-if="editing" :text="t('restore')">
          <UButton icon="i-mdi-restore" color="neutral" variant="ghost" size="sm" :aria-label="t('restore')"
            @click="configStore.resetTimerStats()" />
        </UTooltip>
        <UTooltip :text="t('add')">
          <UButton icon="i-mdi-plus" color="neutral" variant="ghost" size="sm" :aria-label="t('add')"
            @click="openEditor(null)" />
        </UTooltip>
        <UTooltip :text="editing ? t('done') : t('customize')">
          <UButton :icon="editing ? 'i-mdi-check' : 'i-mdi-tune-variant'" :color="editing ? 'primary' : 'neutral'"
            :variant="editing ? 'soft' : 'ghost'" size="sm" :aria-label="editing ? t('done') : t('customize')"
            :aria-pressed="editing" @click="editing = !editing" />
        </UTooltip>
      </div>
    </template>

    <p v-if="editing" class="mb-3 text-xs text-muted">{{ t('editHint') }}</p>

    <div v-if="stats.length" class="grid grid-cols-2 gap-2">
      <TimerGeneralStatTile v-for="(stat, index) in stats" :key="stat.id" :stat="stat" :solves="props.solves"
        :interactive="editing" :class="{ 'col-span-2': index === stats.length - 1 && stats.length % 2 === 1 }"
        @click="openEditor(stat)">
        <template v-if="editing" #actions>
          <div class="-mr-1.5 -mt-0.5 flex shrink-0 text-muted" @click.stop @keydown.stop>
            <UButton icon="i-mdi-chevron-left" color="neutral" variant="link" size="xs" class="p-0.5"
              :aria-label="t('moveBack')" :disabled="index === 0" @click="move(index, -1)" />
            <UButton icon="i-mdi-chevron-right" color="neutral" variant="link" size="xs" class="p-0.5"
              :aria-label="t('moveForward')" :disabled="index === stats.length - 1" @click="move(index, 1)" />
            <UButton icon="i-mdi-close" color="error" variant="link" size="xs" class="p-0.5"
              :aria-label="t('remove')" @click="remove(stat.id)" />
          </div>
        </template>
      </TimerGeneralStatTile>
    </div>

    <div v-else class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-default py-6 text-center">
      <UIcon name="i-mdi-chart-box-outline" class="size-8 text-muted" />
      <p class="text-sm text-muted">{{ t('empty') }}</p>
      <UButton :label="t('add')" icon="i-mdi-plus" size="sm" @click="openEditor(null)" />
    </div>

    <TimerGeneralStatEditor v-model:open="editorOpen" :stat="editorStat" :solves="props.solves" @save="save"
      @remove="remove" />
  </CustomCard>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import type { Solve } from '~/stores/db/solves'
import type { CustomStat } from '~/utils/customStats'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n()
const configStore = useConfigStore()

const stats = computed(() => configStore.timerStats)
const editing = ref(false)

// --- Editor ---------------------------------------------------------------
const editorOpen = ref(false)
const editorStat = ref<CustomStat | null>(null)

function openEditor(stat: CustomStat | null) {
  editorStat.value = stat
  editorOpen.value = true
}

function save(stat: CustomStat) {
  const list = [...stats.value]
  const index = list.findIndex((it) => it.id === stat.id)
  if (index === -1) list.push(stat)
  else list[index] = stat
  configStore.setTimerStats(list)
}

function remove(id: string) {
  configStore.setTimerStats(stats.value.filter((it) => it.id !== id))
}

function move(index: number, offset: number) {
  const target = index + offset
  if (target < 0 || target >= stats.value.length) return
  const list = [...stats.value]
  ;[list[index], list[target]] = [list[target]!, list[index]!]
  configStore.setTimerStats(list)
}
</script>

<i18n src="./Stats.i18n.json"></i18n>
