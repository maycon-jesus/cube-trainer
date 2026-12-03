<template>
  <!--
    One instance per block; `contents` lets the blocks reorder freely below lg:
    mobile: selector, scramble, timer, preview, stats, solves
    md:     selector | stats, scramble, timer, preview, solves
    lg+:    [selector, stats, solves] | [scramble, timer, preview]
  -->
  <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:flex lg:items-start">
    <div class="contents lg:flex lg:w-1/3 lg:flex-col lg:gap-4 2xl:w-1/4">
      <div class="order-1"><slot name="selector" /></div>
      <div class="order-5 md:order-2"><slot name="stats" /></div>
      <div class="order-6 md:col-span-2"><slot name="solves" /></div>
    </div>
    <div class="contents lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-4">
      <div v-if="$slots.scramble" class="order-2 md:order-3 md:col-span-2"><slot name="scramble" /></div>
      <div class="order-3 md:order-4 md:col-span-2"><slot name="timer" /></div>
      <div v-if="$slots.preview" class="order-4 md:order-5 md:col-span-2"><slot name="preview" /></div>
    </div>
  </div>
</template>
