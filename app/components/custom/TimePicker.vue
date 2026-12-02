<template>
  <UInputTime v-model="model" :hour-cycle="hourCycle" v-bind="$attrs">
    <template #trailing>
      <UPopover>
        <UButton color="neutral" variant="link" size="sm" icon="i-mdi-clock-outline" :aria-label="buttonLabel"
          class="px-0" />
        <template #content>
          <div class="flex flex-col gap-3 p-3">
            <UTabs v-model="hourCycle" :items="hourCycleItems" :content="false" size="xs" />
            <div class="flex items-center gap-2">
              <USelect v-model="hourPart" :items="hourItems" class="w-20" />
              <span class="text-muted">:</span>
              <USelect v-model="minutePart" :items="minuteItems" class="w-20" />
              <USelect v-if="hourCycle === 12" v-model="period" :items="periodItems" class="w-20" />
            </div>
          </div>
        </template>
      </UPopover>
    </template>
  </UInputTime>
</template>

<script setup lang="ts">
import { Time } from '@internationalized/date'

defineOptions({ inheritAttrs: false })

defineProps<{
  buttonLabel?: string
}>()

const model = defineModel<Time>()
const hourCycle = defineModel<12 | 24>('hourCycle', { default: 24 })

const current = computed(() => model.value ?? new Time())

const hourCycleItems = [
  { label: '24h', value: 24 },
  { label: '12h', value: 12 },
]
const pad = (n: number) => String(n).padStart(2, '0')
const hourItems = computed(() => hourCycle.value === 24
  ? Array.from({ length: 24 }, (_, h) => ({ label: pad(h), value: h }))
  : Array.from({ length: 12 }, (_, i) => ({ label: pad(i + 1), value: i + 1 })))
const minuteItems = Array.from({ length: 60 }, (_, m) => ({ label: pad(m), value: m }))
const periodItems = [
  { label: 'AM', value: 'AM' },
  { label: 'PM', value: 'PM' },
]

const period = computed({
  get: () => (current.value.hour >= 12 ? 'PM' : 'AM'),
  set: (p: string) => {
    model.value = current.value.set({ hour: (current.value.hour % 12) + (p === 'PM' ? 12 : 0) })
  },
})
const hourPart = computed({
  get: () => (hourCycle.value === 24 ? current.value.hour : current.value.hour % 12 || 12),
  set: (h: number) => {
    const hour = hourCycle.value === 24 ? h : (h % 12) + (period.value === 'PM' ? 12 : 0)
    model.value = current.value.set({ hour })
  },
})
const minutePart = computed({
  get: () => current.value.minute,
  set: (minute: number) => { model.value = current.value.set({ minute }) },
})
</script>
