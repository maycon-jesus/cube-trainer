<script setup lang="ts">
const { t } = useI18n()

usePageSeo('settings', { t })
</script>

<template>
    <div class="mx-auto flex w-full max-w-4xl flex-col gap-10">
        <UPageHeader :title="t('title')" :description="t('subtitle')" class="py-0 border-none" />

        <SettingsAppearanceSection />
        <SettingsDataSection />
    </div>
</template>

<i18n src="./index.i18n.json"></i18n>
