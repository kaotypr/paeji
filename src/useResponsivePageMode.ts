import { useEffect, useState } from 'react'
import type { PageMode, ResolvedPageMode } from './pageModel'

export function useResponsivePageMode(
  pageMode: PageMode,
  breakpoint: number,
): ResolvedPageMode {
  const [isSinglePageViewport, setIsSinglePageViewport] = useState(() =>
    getIsSinglePageViewport(breakpoint),
  )

  useEffect(() => {
    if (pageMode !== 'auto' || typeof window === 'undefined') return

    const query = window.matchMedia(`(max-width: ${breakpoint}px)`)
    const updatePageMode = () => setIsSinglePageViewport(query.matches)

    updatePageMode()
    query.addEventListener('change', updatePageMode)

    return () => query.removeEventListener('change', updatePageMode)
  }, [breakpoint, pageMode])

  if (pageMode === 'single') return 'single'
  if (pageMode === 'spread') return 'spread'

  return isSinglePageViewport ? 'single' : 'spread'
}

function getIsSinglePageViewport(breakpoint: number) {
  if (typeof window === 'undefined' || !window.matchMedia) return false

  return window.matchMedia(`(max-width: ${breakpoint}px)`).matches
}
