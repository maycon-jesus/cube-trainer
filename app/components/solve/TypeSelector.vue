<template>
    <UFormField :label="t('solve.type.label')">
        <USelect v-model="model" :items="items" class="w-full" />
    </UFormField>
</template>

<script setup lang="ts">
import type { SelectItem } from '@nuxt/ui'
import type { Type } from '~/stores/db/solves'

const props = defineProps<{
    showAllOption?: boolean
}>()

const model = defineModel<Type | typeof ALL_TYPES>()

const { t } = useI18n()

const items = computed<SelectItem[]>(() => {
    const all: SelectItem[] = [
        { label: t('solve.type.normal'), value: 'normal', icon: 'i-mdi-timer-outline' },
        { label: t('solve.type.training'), value: 'training', icon: 'i-mdi-school-outline' },
    ]

    if (props.showAllOption) {
        all.unshift({ label: t('solve.type.all'), value: ALL_TYPES })
    }

    return all
})
</script>
