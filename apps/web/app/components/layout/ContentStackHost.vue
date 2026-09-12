<script lang="ts" setup>
  import type { Entity, EntityType } from '~/types/entity'
  import { getCleanPath } from '~/config/routes'
  import { resolveDialog } from '~/lib/dialogResolver'
  import { stackDepthTransformStyle } from '~/lib/stack-depth-transform'
  import { isBrowseFrame, isEntityFrame } from '~/composables/useContentStack'

  const contentStack = useContentStack()
  const route = useRoute()
  const { update: updateItem, remove: removeItem } = useEntities()
  const { getEntityConfig, initialized } = useOntologyRegistry()

  const isEnabled = computed(() => route.meta.contentStack === true)

  const browseLabel = computed(() => {
    const cleanPath = getCleanPath(route.path)
    if (cleanPath.startsWith('/workspace/browse/') && route.params.entityType) {
      const cfg = getEntityConfig(route.params.entityType as string)
      if (cfg?.labelPlural) return cfg.labelPlural
      const slug = String(route.params.entityType)
      return slug.charAt(0).toUpperCase() + slug.slice(1)
    }
    const type = route.query.type
    if (typeof type === 'string' && type.trim() && type !== 'all') {
      const cfg = getEntityConfig(type.trim())
      if (cfg?.labelPlural) return cfg.labelPlural
      const slug = type.trim()
      return slug.charAt(0).toUpperCase() + slug.slice(1)
    }
    return 'Browse'
  })

  watch(
    [isEnabled, browseLabel],
    ([enabled, label]) => {
      contentStack.setRouteActive(enabled)
      if (enabled) {
        contentStack.ensureBrowseRoot(label)
      } else {
        contentStack.reset()
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    contentStack.setRouteActive(false)
    contentStack.reset()
  })

  const entityDialogMeta = computed(() =>
    contentStack.frames.value.map((frame) => {
      if (!isEntityFrame(frame)) return null
      return {
        resolved: resolveDialog(frame.entityType),
        typeConfig: getEntityConfig(frame.entityType),
        frame,
      }
    }),
  )

  function canRenderEntityFrame(index: number): boolean {
    const meta = entityDialogMeta.value[index]
    if (!meta) return true
    if (!meta.resolved.needsTypeConfig) return true
    if (!initialized.value) return false
    return Boolean(meta.typeConfig)
  }

  const showScrim = computed(() => contentStack.entityCount.value > 0)

  async function handleSave(item: Entity) {
    await updateItem(item)
  }

  async function handleDelete(item: Entity) {
    await removeItem(item.id)
    contentStack.pop()
  }

  function handleClose(index: number) {
    if (index === contentStack.frames.value.length - 1) {
      contentStack.pop()
    }
  }

  function frameStyle(index: number): string {
    return stackDepthTransformStyle(contentStack.getFrameTransform(index), { origin: 'center top' })
  }

  function isTopFrame(index: number): boolean {
    return index === contentStack.frames.value.length - 1
  }

  function soleEntityOnStack(): boolean {
    return contentStack.entityCount.value === 1 && isTopFrame(contentStack.frames.value.length - 1)
  }
</script>

<template>
  <div
    :class="
      isEnabled
        ? 'relative flex flex-1 min-h-0 overflow-hidden'
        : 'flex flex-1 min-h-0 overflow-hidden'
    ">
    <slot v-if="!isEnabled" />
    <template v-else>
      <div
        v-if="showScrim"
        class="pointer-events-none absolute inset-0 z-[5] bg-black/25 transition-opacity duration-300"
        aria-hidden="true" />

      <ContentStackEntry
        v-for="(frame, index) in contentStack.frames.value"
        :key="frame.id"
        :frame-index="index">
        <div
          class="absolute inset-3 z-10 flex flex-col min-h-0 rounded-2xl border border-border/80 bg-card shadow-[0_32px_64px_-16px_rgba(0,0,0,0.55)] overflow-hidden"
          :style="frameStyle(index)">
          <!-- Browse root frame -->
          <div v-if="isBrowseFrame(frame)" class="flex flex-1 min-h-0 w-full overflow-hidden">
            <slot />
          </div>

          <!-- Entity frame -->
          <template v-else-if="isEntityFrame(frame)">
            <div
              v-if="!canRenderEntityFrame(index)"
              class="flex flex-1 min-h-0 flex-col items-center justify-center gap-3 p-6">
              <template
                v-if="
                  initialized &&
                  entityDialogMeta[index]?.resolved?.needsTypeConfig &&
                  !entityDialogMeta[index]?.typeConfig
                ">
                <p class="text-sm text-muted-foreground">Could not load this entity type.</p>
                <UiButton variant="outline" size="sm" @click="contentStack.pop()">Close</UiButton>
              </template>
              <Icon v-else name="lucide:loader-circle" class="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
            <component
              v-else
              :is="entityDialogMeta[index]!.resolved!.component"
              class="flex-1 min-h-0 h-full"
              v-bind="{
                open: true,
                variant: 'inline',
                item: JSON.parse(JSON.stringify(frame.item)),
                mode: 'edit',
                canNavigatePrev: isTopFrame(index) && soleEntityOnStack() && contentStack.listNav.value.canPrev,
                canNavigateNext: isTopFrame(index) && soleEntityOnStack() && contentStack.listNav.value.canNext,
                ...(entityDialogMeta[index]!.resolved!.needsTypeConfig
                  ? { typeConfig: entityDialogMeta[index]!.typeConfig }
                  : {}),
              }"
              @update:open="(val: boolean) => { if (!val) handleClose(index) }"
              @close="handleClose(index)"
              @save="handleSave"
              @delete="handleDelete"
              @navigate-prev="contentStack.listNav.value.onPrev?.()"
              @navigate-next="contentStack.listNav.value.onNext?.()" />
          </template>
        </div>
      </ContentStackEntry>
    </template>
  </div>
</template>
