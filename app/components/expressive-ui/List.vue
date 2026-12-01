<template>
    <TransitionGroup tag="ul" name="m3-list" class="m3-seg-list" :class="`m3-seg-list--${tone}`"
        :style="{ '--m3-list-radius': `${radius}px` }">
        <slot />
    </TransitionGroup>
</template>

<script lang="ts" setup>
/**
 * Material 3 Expressive segmented list: items share tight inner corners and
 * the group gets large outer corners. Use with `ExpressiveUiListItem`.
 */
withDefaults(defineProps<{
    /** Outer corner radius, in px. */
    radius?: number
    /** `high` for lists placed on top of a surface container. */
    tone?: 'default' | 'high'
}>(), {
    radius: 32,
    tone: 'default',
})
</script>

<style scoped>
.m3-seg-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 0;
    --m3-list-item-bg: var(--m3-surface-container);
    --m3-list-item-bg-hover: var(--m3-surface-container-high);
}

.m3-seg-list--high {
    gap: 3px;
    --m3-list-item-bg: var(--m3-surface-container-high);
    --m3-list-item-bg-hover: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 13%, rgb(var(--v-theme-surface)));
}
</style>
