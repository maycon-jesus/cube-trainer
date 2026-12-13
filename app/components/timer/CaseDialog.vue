<template>
  <UModal v-model:open="model" :title="props.algorithm.name" :ui="{ footer: 'justify-end' }" scrollable>
    <template #body>
      <div class="flex flex-col gap-4">
        <div class="flex justify-center rounded-lg bg-elevated/50 p-4">
          <NuxtImg :src="props.algorithm.imageUrl" :alt="props.algorithm.name" width="448" height="448"
            class="h-auto w-full max-w-md rounded-lg" />
        </div>
        <!-- Behind a toggle: opening the case to see it better must not give the answer away. -->
        <UCollapsible v-model:open="showSolutions">
          <UButton :label="showSolutions ? t('training.hideSolutions') : t('training.showSolutions')"
            icon="i-mdi-lightbulb-on-outline" trailing-icon="i-mdi-chevron-down" color="neutral" variant="link"
            size="sm" class="group px-0"
            :ui="{ trailingIcon: 'transition-transform group-data-[state=open]:rotate-180' }" />
          <template #content>
            <div class="flex flex-col gap-1 pt-1">
              <code v-for="(solution, i) in props.algorithm.solves" :key="i"
                class="rounded-md bg-primary/10 px-2 py-1 font-mono break-words">{{ solution }}</code>
              <span v-if="props.algorithm.solves.length === 0" class="px-2 text-sm text-muted">
                {{ t('training.noSolutions') }}
              </span>
            </div>
          </template>
        </UCollapsible>
      </div>
    </template>

    <template #footer>
      <UButton :label="t('training.close')" @click="model = false" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
const props = defineProps<{
  algorithm: TrainingSetAlgorithm
}>()

const model = defineModel<boolean>({ default: false })

const { t } = useI18n()

const showSolutions = ref(false)

watch(model, (value) => {
  if (value) showSolutions.value = false
})
</script>
