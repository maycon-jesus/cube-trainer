<template>
  <CustomCard :title="t('title')">
    <div class="flex justify-center py-2">
      <ClientOnly>
        <ScrambleCube :scramble="scramble" :cube-definition="cubeDefinition" class="h-auto w-full"
          :class="SIZE_CLASSES[size]" />
      </ClientOnly>
    </div>
  </CustomCard>
</template>

<script setup lang="ts">
import type { PuzzleDefinition } from '~~/lib/puzzle/puzzlesDefinition'
import type { TimerPreviewSize } from '~/utils/timerLayout'

withDefaults(defineProps<{
  scramble: string
  cubeDefinition?: PuzzleDefinition
  size?: TimerPreviewSize
}>(), { size: 'md' })

const { t } = useI18n()

const SIZE_CLASSES: Record<TimerPreviewSize, string> = {
  sm: 'max-w-[220px]',
  md: 'max-w-[340px]',
  lg: 'max-w-[520px]',
}
</script>

<i18n src="./Preview.i18n.json"></i18n>
