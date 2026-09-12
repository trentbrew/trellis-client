// ============================================================================
// Stack depth transforms — shared by dialog stack and content stack
// ============================================================================

export interface StackDepthTransform {
  scale: number
  offsetY: number
  brightness: number
  interactive: boolean
}

export type StackTransformProfile = 'dialog' | 'content'

const PROFILE_PARAMS: Record<
  StackTransformProfile,
  { scaleStep: number; minScale: number; offsetStep: number; brightnessStep: number; topOffsetY: number }
> = {
  dialog: { scaleStep: 0.03, minScale: 0.78, offsetStep: -28, brightnessStep: 0.12, topOffsetY: 16 },
  content: { scaleStep: 0.055, minScale: 0.68, offsetStep: -40, brightnessStep: 0.16, topOffsetY: 10 },
}

/**
 * Compute CSS transform adjustments for a frame at a given distance from the top.
 *
 * @param distFromTop — 0 = topmost interactive frame; higher = further behind
 * @param stackIndex — frame index in the stack array (>= 0 for stacked frames)
 * @param hasStack — whether any stack entries exist above the base layer
 * @param profile — `content` uses stronger scale/depth for in-main browse stack
 */
export function computeStackDepthTransform(
  distFromTop: number,
  stackIndex: number,
  hasStack: boolean,
  profile: StackTransformProfile = 'dialog',
): StackDepthTransform {
  const p = PROFILE_PARAMS[profile]

  if (distFromTop === 0) {
    return {
      scale: 1,
      offsetY: hasStack && stackIndex >= 0 ? p.topOffsetY : 0,
      brightness: 1,
      interactive: true,
    }
  }
  return {
    scale: Math.max(p.minScale, 1 - distFromTop * p.scaleStep),
    offsetY: distFromTop * p.offsetStep,
    brightness: Math.max(0.35, 1 - distFromTop * p.brightnessStep),
    interactive: false,
  }
}

/** Inline style string for stack depth transforms. */
export function stackDepthTransformStyle(
  t: StackDepthTransform,
  options?: { origin?: string; transition?: boolean },
): string {
  const origin = options?.origin ?? 'top center'
  const transition = options?.transition ?? true
  const parts = [
    `transform: scale(${t.scale}) translateY(${t.offsetY}px)`,
    `filter: brightness(${t.brightness})`,
    `pointer-events: ${t.interactive ? 'auto' : 'none'}`,
    `transform-origin: ${origin}`,
  ]
  if (transition) {
    parts.push(
      'transition: transform 320ms cubic-bezier(0.32, 0.72, 0, 1), filter 320ms ease',
    )
  }
  return parts.join('; ')
}

/** Distance from top for a frame at stackIndex within a stack of size `stackSize`. */
export function stackDistFromTop(stackIndex: number, stackSize: number): number {
  if (stackSize === 0) return 0
  if (stackIndex < 0) return stackSize
  return stackSize - 1 - stackIndex
}
