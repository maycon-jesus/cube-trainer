<template>
    <CustomCard>
        <div class="flex flex-col gap-4">
            <SessionSelector v-model="configStore.sessionId" />
            <PuzzleSelector v-model="configStore.puzzle" />
        </div>
    </CustomCard>
</template>

<script setup lang="ts">
import PuzzleSelector from '~/components/session/PuzzleSelector.vue'
import { useConfigStore } from '~/stores/db/config';

const configStore = useConfigStore()
</script>
