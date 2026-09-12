import type { InjectionKey } from 'vue'
import type { Entity, EntityType } from '~/types/entity'
import { useDialogUrl } from '~/composables/useDialogUrl'
import { computeStackDepthTransform, stackDistFromTop } from '~/lib/stack-depth-transform'

// ============================================================================
// Content Stack — browse root (frame 0) + stacked entity frames
// ============================================================================

export const BROWSE_ROOT_ID = 'browse-root'

export interface ContentStackBrowseFrame {
  kind: 'browse'
  id: typeof BROWSE_ROOT_ID
  label: string
}

export interface ContentStackEntityFrame {
  kind: 'entity'
  id: string
  entityId: string
  entityType: EntityType
  item: Entity
}

export type ContentStackFrame = ContentStackBrowseFrame | ContentStackEntityFrame

export function isBrowseFrame(frame: ContentStackFrame): frame is ContentStackBrowseFrame {
  return frame.kind === 'browse'
}

export function isEntityFrame(frame: ContentStackFrame): frame is ContentStackEntityFrame {
  return frame.kind === 'entity'
}

export const CONTENT_STACK_INDEX_KEY: InjectionKey<Ref<number>> = Symbol('content-stack-index')

const frames = ref<ContentStackFrame[]>([])
const browseLabel = ref('Browse')

export interface ContentStackListNav {
  canPrev: boolean
  canNext: boolean
  onPrev?: () => void
  onNext?: () => void
}

const listNav = ref<ContentStackListNav>({
  canPrev: false,
  canNext: false,
})

/** Set by ContentStackHost when browse content-stack route is active. */
const contentStackRouteActive = ref(false)

export function useContentStack() {
  let route: ReturnType<typeof useRoute> | null = null
  try {
    route = useRoute()
  } catch {
    route = null
  }

  const { pushHash, popHash, clearHash, setOriginHash, hashIds } = useDialogUrl()

  const isRouteEnabled = computed(
    () =>
      frames.value.length > 0 ||
      contentStackRouteActive.value ||
      route?.meta?.contentStack === true,
  )

  const entityFrames = computed(() => frames.value.filter(isEntityFrame))
  const entityCount = computed(() => entityFrames.value.length)

  function setRouteActive(active: boolean) {
    contentStackRouteActive.value = active
  }

  const isActive = computed(() => frames.value.length > 0)
  const size = computed(() => frames.value.length)

  function makeBrowseFrame(label: string): ContentStackBrowseFrame {
    return { kind: 'browse', id: BROWSE_ROOT_ID, label }
  }

  function makeEntityFrame(entityId: string, entityType: EntityType, item: Entity): ContentStackEntityFrame {
    return {
      kind: 'entity',
      id: `content-${entityId}-${Date.now()}`,
      entityId,
      entityType,
      item,
    }
  }

  function setBrowseLabel(label: string) {
    browseLabel.value = label
    const root = frames.value.find(isBrowseFrame)
    if (root) root.label = label
  }

  /** Insert browse root at frame 0 if missing; update label when provided. */
  function ensureBrowseRoot(label?: string) {
    if (label) browseLabel.value = label
    const existing = frames.value.find(isBrowseFrame)
    if (existing) {
      existing.label = browseLabel.value
      if (frames.value[0]?.kind !== 'browse') {
        frames.value = [existing, ...frames.value.filter((f) => !isBrowseFrame(f))]
      }
      return
    }
    frames.value = [makeBrowseFrame(browseLabel.value), ...frames.value]
  }

  /** Open a single entity on top of browse (list click, deep link origin). */
  function openEntity(entityId: string, entityType: EntityType, item: Entity) {
    ensureBrowseRoot()
    const entityFrame = makeEntityFrame(entityId, entityType, item)
    frames.value = [frames.value[0]!, entityFrame]
    setOriginHash(entityId)
  }

  /** Alias for openEntity — list open replaces entity layer, keeps browse root. */
  function replace(entityId: string, entityType: EntityType, item: Entity) {
    openEntity(entityId, entityType, item)
  }

  /** Push a referenced entity onto the stack (keeps browse root). */
  function push(entityId: string, entityType: EntityType, item: Entity) {
    ensureBrowseRoot()
    const top = frames.value[frames.value.length - 1]
    if (top.kind === 'entity' && top.entityId === entityId) return

    frames.value.push(makeEntityFrame(entityId, entityType, item))

    if (hashIds.value.length > 0) {
      pushHash(entityId)
    } else if (entityCount.value === 1) {
      setOriginHash(entityId)
    }
  }

  /** Replace the top entity frame (list prev/next within browse). */
  function replaceTopEntity(entityId: string, entityType: EntityType, item: Entity) {
    ensureBrowseRoot()
    const lastIndex = frames.value.length - 1
    if (lastIndex > 0 && isEntityFrame(frames.value[lastIndex]!)) {
      frames.value[lastIndex] = makeEntityFrame(entityId, entityType, item)
      setOriginHash(entityId)
      return
    }
    openEntity(entityId, entityType, item)
  }

  function pop() {
    if (frames.value.length <= 1) return
    frames.value.pop()
    popHash()
  }

  /** Reset to browse root only (clears entity hash). */
  function clear() {
    const root = frames.value.find(isBrowseFrame) ?? makeBrowseFrame(browseLabel.value)
    frames.value = [root]
    clearHash()
  }

  /** Leave content-stack route — drop all frames. */
  function reset() {
    frames.value = []
    browseLabel.value = 'Browse'
    clearHash()
  }

  function getEntityIds(): string[] {
    return entityFrames.value.map((f) => f.entityId)
  }

  function distFromTop(frameIndex: number): number {
    return stackDistFromTop(frameIndex, frames.value.length)
  }

  function getFrameTransform(frameIndex: number) {
    const d = distFromTop(frameIndex)
    return computeStackDepthTransform(d, frameIndex, frames.value.length > 0, 'content')
  }

  function parentTitle(frameIndex: number): string | undefined {
    if (frameIndex <= 0) return undefined
    const parent = frames.value[frameIndex - 1]
    if (!parent) return undefined
    if (isBrowseFrame(parent)) return parent.label
    return parent.item?.title
  }

  /** Restore entity frames from hash; browse root is always prepended. */
  function restoreFromHash(
    ids: string[],
    resolveItem: (entityId: string) => Entity | undefined,
  ): boolean {
    if (!ids.length) return false

    ensureBrowseRoot()
    const resolved: ContentStackEntityFrame[] = []
    for (const id of ids) {
      const item = resolveItem(id)
      if (!item) continue
      resolved.push(makeEntityFrame(id, item.type as EntityType, item))
    }

    if (!resolved.length) return false
    frames.value = [frames.value[0]!, ...resolved]
    return true
  }

  function setListNavigation(nav: ContentStackListNav) {
    listNav.value = nav
  }

  return {
    frames: readonly(frames),
    entityFrames,
    entityCount,
    listNav,
    isRouteEnabled,
    isActive,
    size,
    setBrowseLabel,
    ensureBrowseRoot,
    openEntity,
    replace,
    replaceTopEntity,
    push,
    pop,
    clear,
    reset,
    getEntityIds,
    distFromTop,
    getFrameTransform,
    parentTitle,
    restoreFromHash,
    setListNavigation,
    setRouteActive,
  }
}
