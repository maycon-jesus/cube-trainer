<script setup lang="ts">
const { t } = useI18n()

usePageSeo('settings')
</script>

<template>
    <ExpressiveUiPage>
        <ExpressiveUiHero :title="t('title')" :subtitle="t('subtitle')" icon="mdi-cog-outline" shape="cookie9" />

        <div class="d-flex flex-column ga-10">
            <SettingsAppearanceSection />
            <SettingsDataSection />
        </div>
    </ExpressiveUiPage>
</template>

<i18n src="./index.i18n.json"></i18n>
