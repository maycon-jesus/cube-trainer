<template>
  <UCard class="bg-linear-to-br from-primary/15 via-primary/5 to-transparent ring-primary/30"
    :ui="{ body: 'flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:p-6 sm:text-start' }">
    <div class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/15">
      <UIcon name="i-mdi-heart" class="size-6 text-primary motion-safe:animate-heartbeat" />
    </div>

    <div class="flex flex-1 flex-col gap-1">
      <h3 class="font-semibold text-highlighted">
        {{ solveCount > 0 ? t('donateCard.titleWithCount', { count: formattedCount }, solveCount) : t('donateCard.title') }}
      </h3>
      <p class="text-sm text-muted">{{ t('donateCard.description') }}</p>
    </div>

    <UButton icon="i-mdi-heart" :label="t('donateCard.cta')" size="lg" class="shrink-0"
      @click="donateModal.show('stats_card')" />
  </UCard>
</template>

<script setup lang="ts">
const props = defineProps<{
  solveCount: number
}>()

const { t, locale } = useI18n({ useScope: 'local' })
const donateModal = useDonateModal()

const formattedCount = computed(() => props.solveCount.toLocaleString(locale.value))
</script>

<i18n lang="json">
{
  "pt": {
    "donateCard": {
      "title": "Curtindo o Cube Trainer?",
      "titleWithCount": "Você já fez {count} solve com o Cube Trainer! | Você já fez {count} solves com o Cube Trainer!",
      "description": "O projeto é open source, gratuito e sem anúncios. Se ele te ajuda a evoluir, considere apoiar o desenvolvimento.",
      "cta": "Apoiar o projeto"
    }
  },
  "en": {
    "donateCard": {
      "title": "Enjoying Cube Trainer?",
      "titleWithCount": "You've done {count} solve with Cube Trainer! | You've done {count} solves with Cube Trainer!",
      "description": "The project is open source, free and ad-free. If it helps you improve, consider supporting its development.",
      "cta": "Support the project"
    }
  },
  "es": {
    "donateCard": {
      "title": "¿Te gusta Cube Trainer?",
      "titleWithCount": "¡Ya hiciste {count} solve con Cube Trainer! | ¡Ya hiciste {count} solves con Cube Trainer!",
      "description": "El proyecto es de código abierto, gratuito y sin anuncios. Si te ayuda a mejorar, considera apoyar su desarrollo.",
      "cta": "Apoyar el proyecto"
    }
  },
  "zh": {
    "donateCard": {
      "title": "喜欢 Cube Trainer 吗？",
      "titleWithCount": "你已经用 Cube Trainer 完成了 {count} 次复原！",
      "description": "本项目开源、免费且无广告。如果它帮助你进步，欢迎支持它的开发。",
      "cta": "支持项目"
    }
  }
}
</i18n>
