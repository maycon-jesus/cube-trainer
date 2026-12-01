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
  <footer class="mt-8 flex flex-col items-center gap-2 pb-2 text-xs text-muted">
    <div class="flex w-full gap-1" aria-hidden="true">
      <span v-for="(color, i) in stickerStrip" :key="i" class="h-1 flex-1 rounded-full"
        :style="{ backgroundColor: color }" />
    </div>

    <div class="flex flex-wrap items-center justify-center gap-1">
      <UBadge :label="`v${version}`" color="neutral" variant="subtle" size="sm" />
      <UButton :to="githubUrl" target="_blank" icon="i-mdi-github" label="GitHub" color="neutral" variant="link"
        size="xs" />
      <UButton :to="buyMeCoffeeUrl" target="_blank" icon="i-mdi-hand-heart" :label="t('footer.donate')"
        color="neutral" variant="link" size="xs" @click="onDonateClick" />
      <UButton :to="licenseUrl" target="_blank" icon="i-mdi-license" :label="t('footer.license')" color="neutral"
        variant="link" size="xs" />
    </div>

    <i18n-t keypath="footer.madeWith" tag="span" class="inline-flex items-center gap-1">
      <template #heart>
        <UIcon name="i-mdi-heart" class="text-primary" />
      </template>
      <template #author>
        <ULink to="https://mayconjesus.dev" target="_blank" class="text-muted hover:text-highlighted">
          Maycon Jesus
        </ULink>
      </template>
    </i18n-t>
  </footer>
</template>

<i18n src="./Footer.i18n.json"></i18n>
