<template>
  <UModal v-model:open="open" :title="t('donate.title')" :description="t('donate.subtitle')"
    :ui="{ content: 'sm:max-w-lg' }" @after:leave="showPix = false">
    <template #body>
      <div class="flex flex-col gap-5">
        <p class="text-sm text-toned">{{ t('donate.intro') }}</p>

        <ul class="flex flex-col gap-2.5 text-sm">
          <li v-for="item in highlights" :key="item.key" class="flex items-start gap-2.5">
            <UIcon :name="item.icon" class="mt-0.5 size-5 shrink-0 text-primary" />
            <span>{{ t(`donate.highlights.${item.key}`) }}</span>
          </li>
        </ul>

        <p class="text-sm text-toned">{{ t('donate.ask') }}</p>

        <div class="grid gap-3" :class="pixKey ? 'sm:grid-cols-2' : ''">
          <UButton :to="buyMeCoffeeUrl" target="_blank" icon="i-mdi-coffee" :label="t('donate.buyMeCoffee')" size="lg"
            block @click="track('buymeacoffee')" />
          <UButton v-if="pixKey" icon="i-mdi-qrcode" :label="t('donate.pix')" size="lg" color="neutral"
            :variant="showPix ? 'solid' : 'outline'" block @click="togglePix" />
        </div>

        <Transition name="pix-reveal">
          <div v-if="pixKey && showPix" class="pix-reveal grid">
            <div class="min-h-0 overflow-hidden">
              <div class="pix-reveal-card m-px flex flex-col gap-2 rounded-lg bg-elevated/50 p-4 ring ring-default">
                <span class="text-xs font-medium text-muted">{{ t('donate.pixKey') }}</span>
                <div class="flex items-center gap-2">
                  <code class="min-w-0 flex-1 truncate font-mono text-sm text-highlighted">{{ pixKey }}</code>
                  <UButton :icon="copied ? 'i-mdi-check' : 'i-mdi-content-copy'"
                    :label="copied ? t('donate.copied') : t('donate.copy')" :color="copied ? 'success' : 'primary'"
                    variant="soft" size="sm" @click="copyPix" />
                </div>
              </div>
            </div>
          </div>
        </Transition>

        <p class="text-center text-xs text-muted">
          {{ t('donate.otherWays') }}
          <ULink :to="githubUrl" target="_blank" class="text-primary hover:underline">GitHub</ULink>
        </p>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
const { t } = useI18n({ useScope: 'local' })
const { public: { buyMeCoffeeUrl, githubUrl, pixKey } } = useRuntimeConfig()
const { open } = useDonateModal()
const { copied, copy } = useCopyToClipboard()
const posthog = usePostHog()

const showPix = ref(false)

const highlights = [
  { key: 'openSource', icon: 'i-mdi-github' },
  { key: 'noAds', icon: 'i-mdi-advertisements-off' },
  { key: 'free', icon: 'i-mdi-gift-outline' },
  { key: 'costs', icon: 'i-mdi-server-network' },
]

function track(method: string) {
  posthog?.capture('donate_method_selected', { method })
}

function togglePix() {
  showPix.value = !showPix.value
  if (showPix.value) track('pix')
}

function copyPix() {
  copy(pixKey)
  posthog?.capture('donate_pix_copied')
}
</script>

<style scoped>
/* Expands height via grid rows (0fr -> 1fr) while the card fades and slides in. */
.pix-reveal {
  grid-template-rows: 1fr;
}

.pix-reveal-enter-active,
.pix-reveal-leave-active {
  transition: grid-template-rows 300ms cubic-bezier(0.22, 1, 0.36, 1), margin 300ms cubic-bezier(0.22, 1, 0.36, 1);
}

.pix-reveal-enter-active .pix-reveal-card,
.pix-reveal-leave-active .pix-reveal-card {
  transition: opacity 250ms ease, transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
}

.pix-reveal-enter-from,
.pix-reveal-leave-to {
  grid-template-rows: 0fr;
  /* Cancels the parent's gap so the layout doesn't jump at the start/end. */
  margin-top: -1.25rem;
}

.pix-reveal-enter-from .pix-reveal-card,
.pix-reveal-leave-to .pix-reveal-card {
  opacity: 0;
  transform: translateY(-0.5rem) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {

  .pix-reveal-enter-active,
  .pix-reveal-leave-active,
  .pix-reveal-enter-active .pix-reveal-card,
  .pix-reveal-leave-active .pix-reveal-card {
    transition: none;
  }
}
</style>

<i18n src="./Modal.i18n.json"></i18n>
