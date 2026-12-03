<template>
    <CustomCard :title="t('timer.solves.title')" :subtitle="t('timer.solves.subtitle', { count: solves.length })">
        <template v-if="type !== 'training'" #title-append>
            <UButton icon="i-mdi-plus" variant="ghost" size="sm" :aria-label="t('timer.solves.add.action')"
                @click="openAddModal = true" />
        </template>

        <ul v-if="solves.length" class="-mx-2 flex flex-col">
            <li v-for="(solve, i) in solves" :key="solve.id"
                class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-elevated"
                @click="openSolveDetails(solve)">
                <span class="w-7 text-xs text-muted">{{ solves.length - i }}.</span>
                <span class="flex-1 font-medium tabular-nums"
                    :class="{ 'line-through text-muted': solve.penalty === 'dnf' }">
                    {{ formatSolve(solve) }}
                </span>
                <UButton icon="i-mdi-numeric-2-box-outline" size="xs" variant="ghost"
                    :color="solve.penalty === '+2' ? PENALTY_COLORS['+2'] : 'neutral'" aria-label="+2"
                    @click.stop="setPenalty(solve, '+2')" />
                <UButton icon="i-mdi-cancel" size="xs" variant="ghost"
                    :color="solve.penalty === 'dnf' ? PENALTY_COLORS.dnf : 'neutral'" aria-label="DNF"
                    @click.stop="setPenalty(solve, 'dnf')" />
                <UButton icon="i-mdi-delete-outline" size="xs" variant="ghost" color="error"
                    :aria-label="t('timer.solves.remove')" @click.stop="removeSolve(solve)" />
            </li>
        </ul>
        <UEmpty v-else :title="t('timer.solves.empty')" icon="i-mdi-timer-outline" variant="naked" />

        <LazySolveDetailsDialog v-if="modalSolve" v-model="openModalSolve" :solve="modalSolve" @set-penalty="setPenalty"
            @delete-solve="removeSolve" />
        <LazySolveAddDialog v-model="openAddModal" :session-id="sessionId" :puzzle="puzzle" :type="type"
            :training-algorithm-id="trainingAlgorithmId" @added="emits('solves-updated')" />
    </CustomCard>
</template>

<script setup lang="ts">
import { useSolvesStore, type Penalty, type Solve, type Type } from '~/stores/db/solves';

defineProps<{
    solves: Solve[],
    sessionId: string,
    puzzle: string,
    type: Type,
    trainingAlgorithmId?: string,
}>()

const emits = defineEmits<{
    (e: 'solves-updated'): void
}>()

const { t } = useI18n()
const solvesStore = useSolvesStore()
const modalSolve = ref<Solve | null>(null)
const openModalSolve = ref(false)
const openAddModal = ref(false)

// --- Solve actions --------------------------------------------------------
async function setPenalty(solve: Solve, penalty: Penalty) {
    const nSolve = { ...solve, penalty: solve.penalty === penalty ? 'none' : penalty }
    await solvesStore.update(nSolve)
    modalSolve.value = nSolve
    emits('solves-updated')
}
async function removeSolve(solve: Solve) {
    if (solve.id !== undefined) await solvesStore.remove(solve.id)
    openModalSolve.value = false
    emits('solves-updated')
}
function openSolveDetails(solve: Solve) {
    modalSolve.value = solve
    openModalSolve.value = true
}
</script>
