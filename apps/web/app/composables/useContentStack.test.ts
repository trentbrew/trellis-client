// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Entity } from '~/types/entity'
import { BROWSE_ROOT_ID, isBrowseFrame, isEntityFrame } from './useContentStack'

const routeMeta = { contentStack: true }
const mockHashIds = { value: [] as string[] }

vi.stubGlobal('useRoute', () => ({
  meta: routeMeta,
  path: '/workspace/browse',
  query: {},
  hash: '',
}))

vi.stubGlobal('useState', (_key: string, init: () => unknown) => {
  return { value: init() }
})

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

import { useContentStack } from './useContentStack'

function makeEntity(id: string, type = 'note'): Entity {
  return { id, type, title: `Entity ${id}` } as Entity
}

describe('useContentStack', () => {
  beforeEach(() => {
    routeMeta.contentStack = true
    mockHashIds.value = []
    const stack = useContentStack()
    stack.reset()
  })

  it('ensureBrowseRoot inserts browse frame at index 0', () => {
    const stack = useContentStack()
    stack.ensureBrowseRoot('Browse')

    expect(stack.size.value).toBe(1)
    expect(stack.isActive.value).toBe(true)
    expect(isBrowseFrame(stack.frames.value[0]!)).toBe(true)
    expect(stack.frames.value[0]?.id).toBe(BROWSE_ROOT_ID)
    expect(stack.entityCount.value).toBe(0)
  })

  it('openEntity keeps browse root and sets origin hash', () => {
    const stack = useContentStack()
    const item = makeEntity('note-1')

    stack.openEntity(item.id, item.type as any, item)

    expect(stack.size.value).toBe(2)
    expect(isBrowseFrame(stack.frames.value[0]!)).toBe(true)
    expect(isEntityFrame(stack.frames.value[1]!)).toBe(true)
    expect(stack.entityCount.value).toBe(1)
    expect(mockHashIds.value).toEqual(['note-1'])
  })

  it('push adds entity frames and extends hash', () => {
    const stack = useContentStack()
    const a = makeEntity('note-1')
    const b = makeEntity('task-2', 'task')

    stack.ensureBrowseRoot()
    stack.openEntity(a.id, a.type as any, a)
    stack.push(b.id, b.type as any, b)

    expect(stack.size.value).toBe(3)
    expect(stack.entityCount.value).toBe(2)
    expect(mockHashIds.value).toEqual(['note-1', 'task-2'])
  })

  it('pop removes top entity but preserves browse root', () => {
    const stack = useContentStack()
    const a = makeEntity('note-1')
    const b = makeEntity('task-2', 'task')

    stack.openEntity(a.id, a.type as any, a)
    stack.push(b.id, b.type as any, b)
    stack.pop()

    expect(stack.size.value).toBe(2)
    expect(stack.entityCount.value).toBe(1)
    expect(mockHashIds.value).toEqual(['note-1'])

    stack.pop()
    expect(stack.size.value).toBe(1)
    expect(isBrowseFrame(stack.frames.value[0]!)).toBe(true)
    expect(stack.entityCount.value).toBe(0)
    expect(mockHashIds.value).toEqual([])
  })

  it('clear resets to browse root only', () => {
    const stack = useContentStack()
    const item = makeEntity('note-1')

    stack.openEntity(item.id, item.type as any, item)
    stack.clear()

    expect(stack.size.value).toBe(1)
    expect(isBrowseFrame(stack.frames.value[0]!)).toBe(true)
    expect(stack.entityCount.value).toBe(0)
    expect(mockHashIds.value).toEqual([])
  })

  it('restoreFromHash prepends browse root before entity frames', () => {
    const stack = useContentStack()
    const a = makeEntity('note-1')
    const b = makeEntity('task-2', 'task')

    const restored = stack.restoreFromHash(['note-1', 'task-2'], (id) =>
      id === 'note-1' ? a : id === 'task-2' ? b : undefined,
    )

    expect(restored).toBe(true)
    expect(stack.size.value).toBe(3)
    expect(isBrowseFrame(stack.frames.value[0]!)).toBe(true)
    expect(stack.getEntityIds()).toEqual(['note-1', 'task-2'])
  })

  it('isRouteEnabled when setRouteActive is true without route meta', () => {
    routeMeta.contentStack = false
    const stack = useContentStack()
    stack.setRouteActive(true)
    expect(stack.isRouteEnabled.value).toBe(true)
  })
})
