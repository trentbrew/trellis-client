<script lang="ts" setup>
  import { CONTENT_STACK_INDEX_KEY } from '~/composables/useContentStack'

  const props = defineProps<{
    frameIndex: number
  }>()

  const indexRef = computed(() => props.frameIndex)
  provide(CONTENT_STACK_INDEX_KEY, indexRef)
</script>

<template>
  <slot />
</template>
