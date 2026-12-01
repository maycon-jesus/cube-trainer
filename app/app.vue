<template>
  <UApp>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>

<script lang="ts" setup>
import { themesCss } from '~~/config/themes'

// Per-locale <html lang>, hreflang alternates (+ x-default), canonical and
// og:locale / og:locale:alternate. Requires i18n.baseUrl to be set.
const i18nHead = useLocaleHead({ dir: true, lang: true, seo: true })
const theme = useAppTheme()

useHead(() => ({
  titleTemplate: '%s — Cube Trainer',
  htmlAttrs: {
    'lang': i18nHead.value.htmlAttrs?.lang,
    'dir': i18nHead.value.htmlAttrs?.dir as 'ltr' | 'rtl' | 'auto' | undefined,
    'data-theme': theme.name.value,
  },
  link: i18nHead.value.link,
  meta: i18nHead.value.meta,
}))

useHead({
  style: [{ key: 'app-themes', innerHTML: themesCss() }],
})
</script>
