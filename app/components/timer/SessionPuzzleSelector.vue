<template>
    <CustomCard>
        <div class="flex flex-col gap-4">
            <SessionSelector v-model="configStore.sessionId" />
            <SessionCubeSelector v-model="configStore.puzzle" />
        </div>
    </CustomCard>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config';

const configStore = useConfigStore()
</script>
