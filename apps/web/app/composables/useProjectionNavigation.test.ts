// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { Entity } from '~/types/entity'

const routeState = {
  meta: { contentStack: true } as Record<string, unknown>,
  path: '/workspace/browse',
  query: {} as Record<string, string>,
  hash: '',
}

const mockHashIds = { value: [] as string[] }

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}))

vi.mock('./useDialogUrl', () => ({
  useDialogUrl: () => ({
    hashIds: mockHashIds,
    pushHash: (id: string) => {
      mockHashIds.value = [...mockHashIds.value, id]
    },
    popHash: () => {
      mockHashIds.value = mockHashIds.value.slice(0, -1)
    },
    clearHash: () => {
      mockHashIds.value = []
    },
    setOriginHash: (id: string) => {
      mockHashIds.value = [id]
    },
  }),
}))

vi.mock('./useWorkspacePath', () => ({
  useWorkspacePath: () => ({
    wp: (path: string) => path,
  }),
}))

vi.mock('./useZoneContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./useZoneContext')>()
  return {
    ...actual,
    useZoneContext: () => ({
      zoneId: ref('entity:founder-facility-lab'),
    }),
  }
})

import { useContentStack } from './useContentStack'
import { useDialogStack } from './useDialogStack'
import { useProjectionNavigation } from './useProjectionNavigation'

function makeEntity(id: string, type = 'note'): Entity {
  return { id, type, title: `Entity ${id}` } as Entity
}

describe('useProjectionNavigation content stack back', () => {
  beforeEach(() => {
    routeState.meta = { contentStack: true }
    routeState.path = '/workspace/browse'
    routeState.query = {}
    routeState.hash = ''
    mockHashIds.value = []

    useContentStack().reset()
    useDialogStack().clear()
    useDialogStack().setOriginatingDialogOpen(false)
  })

  it('prioritizes content stack pop before dialog stack', () => {
    const contentStack = useContentStack()
    const dialogStack = useDialogStack()
    const a = makeEntity('note-1')
    const b = makeEntity('task-2', 'task')

    contentStack.ensureBrowseRoot('Browse')
    contentStack.openEntity(a.id, a.type as any, a)
    contentStack.push(b.id, b.type as any, b)
    dialogStack.push('person-3', 'person' as any, makeEntity('person-3', 'person'))

    const nav = useProjectionNavigation()
    expect(nav.semanticBackAction.value?.kind).toBe('content-stack-pop')
  })

  it('back from entity on stack hints browse root label', () => {
    const contentStack = useContentStack()
    const a = makeEntity('note-1')

    contentStack.ensureBrowseRoot('Browse')
    contentStack.openEntity(a.id, a.type as any, a)

    const nav = useProjectionNavigation()
    expect(nav.semanticBackAction.value?.kind).toBe('content-stack-pop')
    expect(nav.semanticBackAction.value?.label).toBe('Browse')
  })

  it('uses route semantics when only browse root is open', () => {
    const contentStack = useContentStack()
    contentStack.ensureBrowseRoot('Browse')

    const nav = useProjectionNavigation()
    expect(nav.semanticBackAction.value?.kind).not.toBe('content-stack-clear')
    expect(nav.semanticBackAction.value?.kind).not.toBe('content-stack-pop')
  })
})
