<script setup lang="ts">
const { t } = useI18n()
const { public: { version, githubUrl, licenseUrl, buyMeCoffeeUrl } } = useRuntimeConfig()
const posthog = usePostHog()

function onDonateClick() {
  posthog?.capture('donate_clicked', { location: 'footer' })
}

// Decorative WCA-style sticker colors.
const stickers = ['#009b48', '#f5f5f5', '#b71234', '#ffd500', '#0045ad', '#ff5800']
const stickerStrip = [...stickers, ...stickers]
</script>

<template>
  <UFooter :ui="{ container: 'px-0 sm:px-0 lg:px-0 py-4 lg:py-4', top: 'py-0 lg:py-0' }"
    class="mt-8 text-xs text-muted">
    <template #top>
      <div class="flex w-full gap-1" aria-hidden="true">
        <span v-for="(color, i) in stickerStrip" :key="i" class="h-1 flex-1 rounded-full"
          :style="{ backgroundColor: color }" />
      </div>
    </template>

    <template #left>
      <i18n-t keypath="footer.madeWith" tag="span" class="inline-flex items-center gap-1">
        <template #heart>
          <UIcon name="i-mdi-heart" class="text-primary" />
        </template>
        <template #author>
          <ULink to="https://mayconjesus.dev" target="_blank" class="text-muted hover:text-highlighted">Maycon Jesus
          </ULink>
        </template>
      </i18n-t>
    </template>

    <UBadge :label="`v${version}`" color="neutral" variant="subtle" size="sm" />

    <template #right>
      <UButton :to="githubUrl" target="_blank" icon="i-mdi-github" label="GitHub" color="neutral" variant="link"
        size="xs" />
      <UButton :to="buyMeCoffeeUrl" target="_blank" icon="i-mdi-hand-heart" :label="t('footer.donate')" color="neutral"
        variant="link" size="xs" @click="onDonateClick" />
      <UButton :to="licenseUrl" target="_blank" icon="i-mdi-license" :label="t('footer.license')" color="neutral"
        variant="link" size="xs" />
    </template>
  </UFooter>
</template>

<i18n src="./Footer.i18n.json"></i18n>
