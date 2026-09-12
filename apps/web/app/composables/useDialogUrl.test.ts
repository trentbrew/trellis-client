// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseDialogHash, isEntityHashSegment } from './useDialogUrl'

describe('parseDialogHash', () => {
  it('filters non-entity route segments', () => {
    const ids = parseDialogHash(
      '#950827ee-1036-4054-b6b1-a34075a16769+route:contacts',
    )
    expect(ids).toEqual(['950827ee-1036-4054-b6b1-a34075a16769'])
  })

  it('keeps entity-prefixed ids', () => {
    const ids = parseDialogHash('#entity:note-1+entity:task-2')
    expect(ids).toEqual(['entity:note-1', 'entity:task-2'])
  })
})

describe('isEntityHashSegment', () => {
  it('rejects route and ontology keys', () => {
    expect(isEntityHashSegment('route:contacts')).toBe(false)
    expect(isEntityHashSegment('ontology:invoice')).toBe(false)
    expect(isEntityHashSegment('note-1')).toBe(true)
  })
})
