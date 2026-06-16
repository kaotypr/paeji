import { describe, expect, it } from 'vitest'
import {
  createFlipbookView,
  getAdjacentPageIndex,
  getDirectionFromSide,
  getPageDepthState,
  getTurnSide,
  normalizePageIndex,
  type PageModelOptions,
} from '../src/pageModel'

const spreadOptions = {
  coverMode: 'front-back',
  direction: 'ltr',
  mode: 'spread',
  pageCount: 6,
} satisfies PageModelOptions

describe('page model', () => {
  it('places the front cover as a single right-side page', () => {
    const view = createFlipbookView(0, spreadOptions)

    expect(view.isFrontCover).toBe(true)
    expect(view.slots.left.pageIndex).toBeNull()
    expect(view.slots.right.pageIndex).toBe(0)
    expect(getPageDepthState(view, 6)).toEqual({ left: 0, right: 5 })
  })

  it('opens to interior spreads after the cover', () => {
    const view = createFlipbookView(1, spreadOptions)

    expect(view.isFrontCover).toBe(false)
    expect(view.slots.left.pageIndex).toBe(1)
    expect(view.slots.right.pageIndex).toBe(2)
  })

  it('places the back cover as a single left-side page', () => {
    const view = createFlipbookView(5, spreadOptions)

    expect(view.isBackCover).toBe(true)
    expect(view.slots.left.pageIndex).toBe(5)
    expect(view.slots.right.pageIndex).toBeNull()
    expect(getPageDepthState(view, 6)).toEqual({ left: 5, right: 0 })
  })

  it('normalizes arbitrary page indexes to legal cover-aware anchors', () => {
    expect(normalizePageIndex(2, spreadOptions)).toBe(1)
    expect(normalizePageIndex(4, spreadOptions)).toBe(3)
  })

  it('collapses to one page per state in single mode', () => {
    const singleOptions = {
      ...spreadOptions,
      mode: 'single',
    } satisfies PageModelOptions
    const view = createFlipbookView(2, singleOptions)

    expect(view.slots.left.pageIndex).toBeNull()
    expect(view.slots.right.pageIndex).toBe(2)
    expect(getAdjacentPageIndex(2, 'next', false, singleOptions)).toBe(3)
  })

  it('mirrors spread order and turn sides in RTL mode', () => {
    const rtlOptions = {
      ...spreadOptions,
      direction: 'rtl',
    } satisfies PageModelOptions
    const view = createFlipbookView(1, rtlOptions)

    expect(view.slots.left.pageIndex).toBe(2)
    expect(view.slots.right.pageIndex).toBe(1)
    expect(getTurnSide('next', 'rtl')).toBe('left')
    expect(getDirectionFromSide('left', 'rtl')).toBe('next')
  })
})
