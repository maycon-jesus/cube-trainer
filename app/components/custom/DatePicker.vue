<template>
  <UInputDate ref="inputDate" v-model="model" v-bind="$attrs">
    <template #trailing>
      <UPopover :reference="inputDate?.inputsRef[3]?.$el">
        <UButton color="neutral" variant="link" size="sm" icon="i-mdi-calendar" :aria-label="buttonLabel"
          class="px-0" />
        <template #content>
          <UCalendar v-model="model" class="p-2" />
        </template>
      </UPopover>
    </template>
  </UInputDate>
</template>

<script setup lang="ts">
import type { CalendarDate } from '@internationalized/date'

defineOptions({ inheritAttrs: false })

defineProps<{
  buttonLabel?: string
}>()

const model = defineModel<CalendarDate>()
const inputDate = useTemplateRef('inputDate')
</script>
