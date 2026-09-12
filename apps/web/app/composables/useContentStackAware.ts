import { CONTENT_STACK_INDEX_KEY } from '~/composables/useContentStack'

/**
 * Stack-aware styling for content stack frames inside `<main>`.
 */
export function useContentStackAware() {
  const contentStack = useContentStack()
  const injectedIndex = inject(CONTENT_STACK_INDEX_KEY, ref(-1))

  const frameIndex = computed(() => injectedIndex.value)
  const isStacked = computed(() => frameIndex.value > 0)

  const stackTransform = computed(() => contentStack.getFrameTransform(frameIndex.value))

  const parentTitle = computed(() => contentStack.parentTitle(frameIndex.value))

  function onBack() {
    contentStack.pop()
  }

  function buildFrameStyle(): string {
    const t = stackTransform.value
    const parts = [
      `transform: scale(${t.scale}) translateY(${t.offsetY}px)`,
      `filter: brightness(${t.brightness})`,
      `pointer-events: ${t.interactive ? 'auto' : 'none'}`,
      'transition: transform 300ms cubic-bezier(0.32, 0.72, 0, 1), filter 300ms ease',
    ]
    return parts.join('; ')
  }

  return {
    frameIndex,
    isStacked,
    stackTransform,
    parentTitle,
    onBack,
    buildFrameStyle,
  }
}
