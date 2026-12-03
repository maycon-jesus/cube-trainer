<template>
    <Transition enter-active-class="transition-opacity duration-300" leave-active-class="transition-opacity duration-500"
        enter-from-class="opacity-0" leave-to-class="opacity-0">
        <div v-if="loader.loading" class="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-default">
            <img :src="logo" alt="" width="96" height="96" class="size-24 animate-pulse">
            <UProgress class="w-48" />
        </div>
    </Transition>
</template>

<script lang="ts" setup>
import logo from '~/assets/logo-color.svg'

const loader = useLoader()
</script>
