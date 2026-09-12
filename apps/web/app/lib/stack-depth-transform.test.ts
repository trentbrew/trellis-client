// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { computeStackDepthTransform, stackDistFromTop } from './stack-depth-transform'

describe('stack-depth-transform', () => {
  it('returns interactive top frame transform', () => {
    const t = computeStackDepthTransform(0, 1, true)
    expect(t.scale).toBe(1)
    expect(t.offsetY).toBe(16)
    expect(t.brightness).toBe(1)
    expect(t.interactive).toBe(true)
  })

  it('returns background frame transform with reduced scale and brightness', () => {
    const t = computeStackDepthTransform(2, -1, true)
    expect(t.scale).toBeLessThan(1)
    expect(t.offsetY).toBeLessThan(0)
    expect(t.brightness).toBeLessThan(1)
    expect(t.interactive).toBe(false)
  })

  it('uses stronger depth for content stack profile', () => {
    const dialog = computeStackDepthTransform(1, -1, true, 'dialog')
    const content = computeStackDepthTransform(1, -1, true, 'content')
    expect(content.scale).toBeLessThan(dialog.scale)
    expect(content.brightness).toBeLessThan(dialog.brightness)
  })
})
