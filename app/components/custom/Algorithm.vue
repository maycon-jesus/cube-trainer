<template>
  <div class="flex flex-col gap-1">
    <div v-for="(alg, i) in algorithms" :key="i" class="flex items-center gap-1">
      <code
        class="flex min-w-0 flex-1 flex-wrap rounded-md font-mono font-medium text-highlighted ring ring-inset"
        :class="[
          props.color === 'neutral' ? 'bg-elevated ring-accented' : 'bg-primary/10 ring-primary/25',
          props.size === 'sm' ? 'gap-x-1.5 gap-y-0.5 px-2 py-1 text-sm' : 'gap-x-2 gap-y-1 px-2.5 py-1.5',
        ]"
      ><span v-for="(move, j) in alg" :key="j">{{ move }}</span></code>
      <UTooltip v-if="props.copyable" :text="t('algorithm.copy')">
        <UButton
          :icon="copiedIndex === i ? 'i-mdi-check' : 'i-mdi-content-copy'"
          :color="copiedIndex === i ? 'success' : 'neutral'"
          variant="ghost"
          :size="props.size === 'sm' ? 'xs' : 'sm'"
          :aria-label="t('algorithm.copy')"
          @click.stop="onCopy(alg.join(' '), i)"
        />
      </UTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  /** One algorithm or a list of alternatives, each rendered on its own line. */
  algorithm: string | string[]
  /** Shows a copy button next to each algorithm. */
  copyable?: boolean
  size?: 'sm' | 'md'
  color?: 'primary' | 'neutral'
}>(), {
  copyable: false,
  size: 'md',
  color: 'primary',
})

const { t } = useI18n({ useScope: 'local' })

/** Each algorithm split into its moves, so they can be spaced apart for readability. */
const algorithms = computed(() => (Array.isArray(props.algorithm) ? props.algorithm : [props.algorithm])
  .map(alg => alg.trim().split(/\s+/).filter(Boolean)))

const { copied, copy } = useCopyToClipboard()
const lastCopied = ref<number>()
const copiedIndex = computed(() => (copied.value ? lastCopied.value : undefined))

function onCopy(alg: string, i: number) {
  lastCopied.value = i
  copy(alg)
}
</script>

<i18n src="./Algorithm.i18n.json"></i18n>
