export type FlipDirection = 'next' | 'previous'
export type PageMode = 'auto' | 'single' | 'spread'
export type ResolvedPageMode = 'single' | 'spread'
export type CoverMode = 'none' | 'front-back'
export type ReadingDirection = 'ltr' | 'rtl'
export type PageSide = 'left' | 'right'

export type PageSlotRole = 'blank' | 'cover' | 'page'

export type PageSlot = {
  side: PageSide
  pageIndex: number | null
  role: PageSlotRole
}

export type FlipbookView = {
  pageIndex: number
  mode: ResolvedPageMode
  slots: Record<PageSide, PageSlot>
  isFrontCover: boolean
  isBackCover: boolean
  visiblePageIndexes: number[]
}

export type PageModelOptions = {
  coverMode: CoverMode
  direction: ReadingDirection
  mode: ResolvedPageMode
  pageCount: number
}

export type PageDepthState = {
  left: number
  right: number
}

const SIDES = ['left', 'right'] as const

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function oppositeSide(side: PageSide): PageSide {
  return side === 'left' ? 'right' : 'left'
}

export function getTurnSide(
  direction: FlipDirection,
  readingDirection: ReadingDirection,
): PageSide {
  const nextSide = readingDirection === 'ltr' ? 'right' : 'left'

  return direction === 'next' ? nextSide : oppositeSide(nextSide)
}

export function getDirectionFromSide(
  side: PageSide,
  readingDirection: ReadingDirection,
): FlipDirection {
  return side === getTurnSide('next', readingDirection) ? 'next' : 'previous'
}

export function normalizePageIndex(
  pageIndex: number,
  options: PageModelOptions,
) {
  const anchors = getPageAnchors(options)
  if (anchors.length === 0) return 0

  const clampedPage = clamp(Math.round(pageIndex), 0, options.pageCount - 1)
  const exactAnchor = anchors.find((anchor) => anchor === clampedPage)

  if (exactAnchor !== undefined) return exactAnchor

  return anchors.reduce((current, anchor) =>
    Math.abs(anchor - clampedPage) < Math.abs(current - clampedPage)
      ? anchor
      : current,
  )
}

export function getAdjacentPageIndex(
  pageIndex: number,
  direction: FlipDirection,
  loop: boolean,
  options: PageModelOptions,
) {
  const anchors = getPageAnchors(options)
  if (anchors.length === 0) return 0

  const normalizedPage = normalizePageIndex(pageIndex, options)
  const currentAnchorIndex = anchors.indexOf(normalizedPage)
  const offset = direction === 'next' ? 1 : -1
  const nextAnchorIndex = currentAnchorIndex + offset

  if (nextAnchorIndex >= 0 && nextAnchorIndex < anchors.length) {
    return anchors[nextAnchorIndex]
  }

  if (!loop) return normalizedPage

  return direction === 'next' ? anchors[0] : anchors[anchors.length - 1]
}

export function canTurnPage(
  pageIndex: number,
  direction: FlipDirection,
  loop: boolean,
  options: PageModelOptions,
) {
  return getAdjacentPageIndex(pageIndex, direction, loop, options) !== pageIndex
}

export function createFlipbookView(
  pageIndex: number,
  options: PageModelOptions,
): FlipbookView {
  const normalizedPage = normalizePageIndex(pageIndex, options)
  const slots = createBlankSlots()

  if (options.pageCount <= 0) {
    return {
      pageIndex: 0,
      mode: options.mode,
      slots,
      isFrontCover: false,
      isBackCover: false,
      visiblePageIndexes: [],
    }
  }

  const lastPageIndex = options.pageCount - 1
  const hasCovers = options.coverMode === 'front-back'
  const isFrontCover =
    hasCovers && options.mode === 'spread' && normalizedPage === 0
  const isBackCover =
    hasCovers &&
    options.mode === 'spread' &&
    options.pageCount > 1 &&
    normalizedPage === lastPageIndex

  if (options.mode === 'single') {
    const side = options.direction === 'ltr' ? 'right' : 'left'
    slots[side] = createPageSlot(side, normalizedPage, options)
  } else if (isFrontCover) {
    const side = options.direction === 'ltr' ? 'right' : 'left'
    slots[side] = createPageSlot(side, 0, options)
  } else if (isBackCover) {
    const side = options.direction === 'ltr' ? 'left' : 'right'
    slots[side] = createPageSlot(side, lastPageIndex, options)
  } else {
    const leftIndex =
      options.direction === 'ltr' ? normalizedPage : normalizedPage + 1
    const rightIndex =
      options.direction === 'ltr' ? normalizedPage + 1 : normalizedPage

    slots.left = createPageSlot(
      'left',
      getInteriorPageIndex(leftIndex, options),
      options,
    )
    slots.right = createPageSlot(
      'right',
      getInteriorPageIndex(rightIndex, options),
      options,
    )
  }

  const visiblePageIndexes = SIDES.map((side) => slots[side].pageIndex).filter(
    (slotPageIndex): slotPageIndex is number => slotPageIndex !== null,
  )

  return {
    pageIndex: normalizedPage,
    mode: options.mode,
    slots,
    isFrontCover,
    isBackCover,
    visiblePageIndexes,
  }
}

export function getPageDepthState(view: FlipbookView, pageCount: number) {
  const visibleIndexes = view.visiblePageIndexes
  if (visibleIndexes.length === 0 || pageCount <= 1) {
    return { left: 0, right: 0 } satisfies PageDepthState
  }

  const firstVisiblePage = Math.min(...visibleIndexes)
  const lastVisiblePage = Math.max(...visibleIndexes)

  return {
    left: firstVisiblePage,
    right: Math.max(0, pageCount - lastVisiblePage - 1),
  } satisfies PageDepthState
}

function getPageAnchors(options: PageModelOptions) {
  if (options.pageCount <= 0) return []
  if (options.mode === 'single') {
    return Array.from({ length: options.pageCount }, (_, index) => index)
  }

  if (options.coverMode === 'none') {
    return Array.from(
      { length: Math.ceil(options.pageCount / 2) },
      (_, index) => index * 2,
    )
  }

  if (options.pageCount === 1) return [0]

  const lastPageIndex = options.pageCount - 1
  const anchors = [0]

  for (let index = 1; index < lastPageIndex; index += 2) {
    anchors.push(index)
  }

  if (anchors[anchors.length - 1] !== lastPageIndex) {
    anchors.push(lastPageIndex)
  }

  return anchors
}

function createBlankSlots() {
  return {
    left: { side: 'left', pageIndex: null, role: 'blank' },
    right: { side: 'right', pageIndex: null, role: 'blank' },
  } as Record<PageSide, PageSlot>
}

function createPageSlot(
  side: PageSide,
  pageIndex: number | null,
  options: PageModelOptions,
): PageSlot {
  if (pageIndex === null) return { side, pageIndex, role: 'blank' }

  const isCover =
    options.coverMode === 'front-back' &&
    options.pageCount > 0 &&
    (pageIndex === 0 || pageIndex === options.pageCount - 1)

  return {
    side,
    pageIndex,
    role: isCover ? 'cover' : 'page',
  }
}

function getInteriorPageIndex(
  pageIndex: number,
  options: PageModelOptions,
) {
  if (pageIndex < 0 || pageIndex >= options.pageCount) return null
  if (
    options.coverMode === 'front-back' &&
    options.pageCount > 1 &&
    pageIndex === options.pageCount - 1
  ) {
    return null
  }

  return pageIndex
}
