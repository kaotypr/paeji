import {
  Children,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  applyTurnProgress,
  resetTurnElement,
  type FlipCorner,
  type FlipbookAnimationOptions,
} from './flipAnimation'
import {
  canTurnPage,
  clamp,
  createFlipbookView,
  getAdjacentPageIndex,
  getDirectionFromSide,
  getPageDepthState,
  getTurnSide,
  normalizePageIndex,
  oppositeSide,
  type CoverMode,
  type FlipDirection,
  type FlipbookView,
  type PageMode,
  type PageSide,
  type ReadingDirection,
} from './pageModel'
import { useResponsivePageMode } from './useResponsivePageMode'

export type {
  CoverMode,
  FlipDirection,
  PageMode,
  ReadingDirection,
  ResolvedPageMode,
} from './pageModel'
export type { FlipbookAnimationOptions } from './flipAnimation'

export type FlipbookHandle = {
  next: () => void
  previous: () => void
  goTo: (pageIndex: number) => void
}

export type FlipbookControlsOptions = {
  visible?: boolean
  previousLabel?: ReactNode
  nextLabel?: ReactNode
}

export type FlipbookGestureOptions = {
  enabled?: boolean
  clickDistance?: number
  dragThreshold?: number
  dropZone?: number
  velocityThreshold?: number
}

export type FlipbookPageDepthOptions = {
  enabled?: boolean
  max?: number
  opacity?: number
  width?: number
}

export type FlipbookClassNames = {
  root?: string
  stage?: string
  page?: string
  controls?: string
  turn?: string
}

export type FlipbookProps = {
  pages?: ReactNode[]
  children?: ReactNode
  pageIndex?: number
  defaultPageIndex?: number
  onPageChange?: (pageIndex: number, direction: FlipDirection) => void
  loop?: boolean
  pageMode?: PageMode
  coverMode?: CoverMode
  direction?: ReadingDirection
  animation?: FlipbookAnimationOptions
  gestures?: FlipbookGestureOptions
  controls?: boolean | FlipbookControlsOptions
  pageDepth?: boolean | FlipbookPageDepthOptions
  classNames?: FlipbookClassNames
  className?: string
  style?: CSSProperties
  width?: number | string
  height?: number | string
  aspectRatio?: string
  durationMs?: number
  perspective?: number
  dragThreshold?: number
  responsiveBreakpoint?: number
  ariaLabel?: string
}

const EMPTY_PAGE = <div aria-hidden="true" />
const DEFAULT_TURN_EASE = 'power2.out'
const DEFAULT_TURN_DEGREES = 179
const DEFAULT_DURATION_MS = 1040
const DEFAULT_PERSPECTIVE = 2200
const DEFAULT_DRAG_THRESHOLD = 0.42
const DEFAULT_CLICK_DISTANCE = 8
const DEFAULT_DROP_ZONE = 0.46
const DEFAULT_VELOCITY_THRESHOLD = 0.045
const DEFAULT_RESPONSIVE_BREAKPOINT = 720

type TurnPhase = 'dragging' | 'programmatic' | 'settling' | 'cancelling'

type TurnState = {
  corner: FlipCorner
  direction: FlipDirection
  fromView: FlipbookView
  phase: TurnPhase
  side: PageSide
  toView: FlipbookView
}

type DragState = {
  direction: FlipDirection
  lastTime: number
  lastX: number
  pointerId: number
  progress: number
  pointerYRatio: number
  side: PageSide
  startX: number
  startY: number
  turn: TurnState
  velocity: number
}

type NormalizedControls = {
  visible: boolean
  previousLabel: ReactNode
  nextLabel: ReactNode
}

type NormalizedPageDepth = Required<FlipbookPageDepthOptions>

function getPageContent(pages: ReactNode[], index: number | null) {
  return index !== null && index >= 0 && index < pages.length
    ? pages[index]
    : EMPTY_PAGE
}

function normalizeControls(
  controls: boolean | FlipbookControlsOptions | undefined,
): NormalizedControls {
  if (controls === false) {
    return { visible: false, previousLabel: 'Previous', nextLabel: 'Next' }
  }

  if (controls === true || controls === undefined) {
    return { visible: true, previousLabel: 'Previous', nextLabel: 'Next' }
  }

  return {
    visible: controls.visible ?? true,
    previousLabel: controls.previousLabel ?? 'Previous',
    nextLabel: controls.nextLabel ?? 'Next',
  }
}

function normalizePageDepth(
  pageDepth: boolean | FlipbookPageDepthOptions | undefined,
): NormalizedPageDepth {
  if (pageDepth === false) {
    return { enabled: false, max: 14, opacity: 0.42, width: 34 }
  }

  if (pageDepth === true || pageDepth === undefined) {
    return { enabled: true, max: 14, opacity: 0.42, width: 34 }
  }

  return {
    enabled: pageDepth.enabled ?? true,
    max: pageDepth.max ?? 14,
    opacity: pageDepth.opacity ?? 0.42,
    width: pageDepth.width ?? 34,
  }
}

function usePrefersReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false

    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return

    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => setPrefersReducedMotion(query.matches)

    updatePreference()
    query.addEventListener('change', updatePreference)

    return () => query.removeEventListener('change', updatePreference)
  }, [])

  return prefersReducedMotion
}

export const Flipbook = forwardRef<FlipbookHandle, FlipbookProps>(
  (
    {
      pages,
      children,
      pageIndex,
      defaultPageIndex = 0,
      onPageChange,
      loop = false,
      pageMode = 'auto',
      coverMode = 'front-back',
      direction = 'ltr',
      animation,
      gestures,
      controls,
      pageDepth,
      classNames,
      className,
      style,
      width = 'min(92vw, 900px)',
      height,
      aspectRatio = '3 / 2',
      durationMs,
      perspective,
      dragThreshold,
      responsiveBreakpoint = DEFAULT_RESPONSIVE_BREAKPOINT,
      ariaLabel = 'Flipbook',
    },
    ref,
  ) => {
    const stageRef = useRef<HTMLDivElement>(null)
    const turnRef = useRef<HTMLDivElement>(null)
    const timeoutRef = useRef<number | null>(null)
    const dragStateRef = useRef<DragState | null>(null)
    const activeTurnRef = useRef<TurnState | null>(null)
    const activeTurnKeyRef = useRef<string | null>(null)
    const pageList = useMemo(
      () => pages ?? Children.toArray(children),
      [children, pages],
    )
    const resolvedPageMode = useResponsivePageMode(
      pageMode,
      responsiveBreakpoint,
    )
    const pageModelOptions = useMemo(
      () => ({
        coverMode,
        direction,
        mode: resolvedPageMode,
        pageCount: pageList.length,
      }),
      [coverMode, direction, pageList.length, resolvedPageMode],
    )
    const lastPageIndex = Math.max(pageList.length - 1, 0)
    const isControlled = pageIndex !== undefined
    const [internalPageIndex, setInternalPageIndex] = useState(() =>
      clamp(defaultPageIndex, 0, lastPageIndex),
    )
    const [activeTurn, setActiveTurn] = useState<TurnState | null>(null)
    const prefersReducedMotion = usePrefersReducedMotion()

    const configuredDurationMs =
      animation?.durationMs ?? durationMs ?? DEFAULT_DURATION_MS
    const reducedMotionDurationMs = animation?.reducedMotionDurationMs ?? 1
    const activeDurationMs = prefersReducedMotion
      ? reducedMotionDurationMs
      : configuredDurationMs
    const turnEase = animation?.ease ?? DEFAULT_TURN_EASE
    const turnDegrees = animation?.degrees ?? DEFAULT_TURN_DEGREES
    const configuredPerspective =
      animation?.perspective ?? perspective ?? DEFAULT_PERSPECTIVE
    const gestureConfig = {
      enabled: gestures?.enabled ?? true,
      clickDistance: gestures?.clickDistance ?? DEFAULT_CLICK_DISTANCE,
      dragThreshold:
        gestures?.dragThreshold ?? dragThreshold ?? DEFAULT_DRAG_THRESHOLD,
      dropZone: gestures?.dropZone ?? DEFAULT_DROP_ZONE,
      velocityThreshold:
        gestures?.velocityThreshold ?? DEFAULT_VELOCITY_THRESHOLD,
    }
    const normalizedControls = normalizeControls(controls)
    const normalizedPageDepth = normalizePageDepth(pageDepth)
    const hasPages = pageList.length > 0
    const activePageIndex = hasPages
      ? normalizePageIndex(
          isControlled ? pageIndex : internalPageIndex,
          pageModelOptions,
        )
      : 0
    const currentView = createFlipbookView(activePageIndex, pageModelOptions)
    const displayView = activeTurn?.fromView ?? currentView
    const underlayView = activeTurn?.toView ?? currentView
    const canGoPrevious = canTurnPage(
      activePageIndex,
      'previous',
      loop,
      pageModelOptions,
    )
    const canGoNext = canTurnPage(
      activePageIndex,
      'next',
      loop,
      pageModelOptions,
    )
    const depthState = getPageDepthState(displayView, pageList.length)
    const boundedDepthState = {
      left: Math.min(depthState.left, normalizedPageDepth.max),
      right: Math.min(depthState.right, normalizedPageDepth.max),
    }

    activeTurnRef.current = activeTurn

    useEffect(() => {
      if (!hasPages) return

      const normalizedPage = normalizePageIndex(
        internalPageIndex,
        pageModelOptions,
      )

      if (normalizedPage !== internalPageIndex) {
        setInternalPageIndex(normalizedPage)
      }
    }, [hasPages, internalPageIndex, pageModelOptions])

    useEffect(
      () => () => {
        if (timeoutRef.current !== null) {
          window.clearTimeout(timeoutRef.current)
        }

        if (turnRef.current) {
          resetTurnElement(turnRef.current, 'right', 'bottom')
        }
      },
      [],
    )

    const clearTurnTimeout = useCallback(() => {
      if (timeoutRef.current === null) return

      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }, [])

    const commitPage = useCallback(
      (nextPageIndex: number, nextDirection: FlipDirection) => {
        if (!hasPages) return

        const normalizedPage = normalizePageIndex(
          nextPageIndex,
          pageModelOptions,
        )

        if (!isControlled) {
          setInternalPageIndex(normalizedPage)
        }

        onPageChange?.(normalizedPage, nextDirection)
      },
      [hasPages, isControlled, onPageChange, pageModelOptions],
    )

    const finishTurn = useCallback(
      (turn: TurnState) => {
        const turnElement = turnRef.current
        if (!hasPages || !turnElement) return

        clearTurnTimeout()
        const settlingTurn = { ...turn, phase: 'settling' } satisfies TurnState
        activeTurnRef.current = settlingTurn
        setActiveTurn(settlingTurn)
        applyTurnProgress(turnElement, {
          direction: turn.direction,
          durationMs: configuredDurationMs,
          ease: turnEase,
          immediate: false,
          progress: 1,
          reducedMotion: prefersReducedMotion,
          reducedMotionDurationMs,
          side: turn.side,
          corner: turn.corner,
          turnDegrees,
        })
        timeoutRef.current = window.setTimeout(() => {
          commitPage(turn.toView.pageIndex, turn.direction)
          dragStateRef.current = null
          activeTurnRef.current = null
          setActiveTurn(null)
          timeoutRef.current = null
        }, activeDurationMs)
      },
      [
        activeDurationMs,
        clearTurnTimeout,
        commitPage,
        configuredDurationMs,
        hasPages,
        prefersReducedMotion,
        reducedMotionDurationMs,
        turnDegrees,
        turnEase,
      ],
    )

    const cancelTurn = useCallback(
      (turn: TurnState) => {
        const turnElement = turnRef.current
        if (!turnElement) return

        clearTurnTimeout()
        const cancellingTurn = {
          ...turn,
          phase: 'cancelling',
        } satisfies TurnState
        activeTurnRef.current = cancellingTurn
        setActiveTurn(cancellingTurn)
        applyTurnProgress(turnElement, {
          direction: turn.direction,
          durationMs: configuredDurationMs,
          ease: turnEase,
          immediate: false,
          progress: 0,
          reducedMotion: prefersReducedMotion,
          reducedMotionDurationMs,
          side: turn.side,
          corner: turn.corner,
          turnDegrees,
        })
        timeoutRef.current = window.setTimeout(() => {
          dragStateRef.current = null
          activeTurnRef.current = null
          setActiveTurn(null)
          timeoutRef.current = null
        }, activeDurationMs)
      },
      [
        activeDurationMs,
        clearTurnTimeout,
        configuredDurationMs,
        prefersReducedMotion,
        reducedMotionDurationMs,
        turnDegrees,
        turnEase,
      ],
    )

    const beginTurn = useCallback(
      (
        nextDirection: FlipDirection,
        phase: TurnPhase,
        corner: FlipCorner = 'bottom',
      ) => {
        if (!hasPages || activeTurnRef.current) return null

        const targetPageIndex = getAdjacentPageIndex(
          activePageIndex,
          nextDirection,
          loop,
          pageModelOptions,
        )

        if (targetPageIndex === activePageIndex) return null

        const nextTurn = {
          corner,
          direction: nextDirection,
          fromView: createFlipbookView(activePageIndex, pageModelOptions),
          phase,
          side: getTurnSide(nextDirection, direction),
          toView: createFlipbookView(targetPageIndex, pageModelOptions),
        } satisfies TurnState

        activeTurnRef.current = nextTurn
        setActiveTurn(nextTurn)
        return nextTurn
      },
      [activePageIndex, direction, hasPages, loop, pageModelOptions],
    )

    const animateTurn = useCallback(
      (nextDirection: FlipDirection) => {
        beginTurn(nextDirection, 'programmatic', 'bottom')
      },
      [beginTurn],
    )

    useLayoutEffect(() => {
      const turnElement = turnRef.current
      if (!turnElement || !activeTurn) {
        activeTurnKeyRef.current = null
        return
      }

      const turnKey = `${activeTurn.direction}:${activeTurn.fromView.pageIndex}:${activeTurn.toView.pageIndex}:${activeTurn.side}:${activeTurn.corner}`
      const isNewTurn = activeTurnKeyRef.current !== turnKey
      activeTurnKeyRef.current = turnKey

      if (!isNewTurn) return

      resetTurnElement(turnElement, activeTurn.side, activeTurn.corner)

      if (activeTurn.phase === 'dragging') {
        applyTurnProgress(turnElement, {
          direction: activeTurn.direction,
          durationMs: configuredDurationMs,
          ease: turnEase,
          progress: 0.025,
          reducedMotion: prefersReducedMotion,
          reducedMotionDurationMs,
          side: activeTurn.side,
          corner: activeTurn.corner,
          turnDegrees,
        })
      }

      if (activeTurn.phase === 'programmatic') {
        window.setTimeout(() => {
          if (activeTurnRef.current === activeTurn) {
            finishTurn(activeTurn)
          }
        }, 0)
      }
    }, [
      activeTurn,
      configuredDurationMs,
      finishTurn,
      prefersReducedMotion,
      reducedMotionDurationMs,
      turnDegrees,
      turnEase,
    ])

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
      if (
        event.button !== 0 ||
        !gestureConfig.enabled ||
        !hasPages ||
        activeTurnRef.current
      ) {
        return
      }

      const stage = stageRef.current
      if (!stage) return

      const rect = stage.getBoundingClientRect()
      const pointerRatio = (event.clientX - rect.left) / rect.width
      const pointerYRatio =
        rect.height > 0
          ? clamp((event.clientY - rect.top) / rect.height, 0, 1)
          : 0.86
      const side: PageSide = pointerRatio < 0.5 ? 'left' : 'right'
      const corner: FlipCorner = pointerYRatio < 0.5 ? 'top' : 'bottom'
      const nextDirection = getDirectionFromSide(side, direction)
      const canTurn =
        nextDirection === 'previous' ? canGoPrevious : canGoNext
      const turn = canTurn ? beginTurn(nextDirection, 'dragging', corner) : null

      if (!turn) return

      event.preventDefault()
      stage.setPointerCapture?.(event.pointerId)
      dragStateRef.current = {
        direction: nextDirection,
        lastX: event.clientX,
        lastTime: performance.now(),
        pointerId: event.pointerId,
        progress: 0.025,
        pointerYRatio,
        side,
        startX: event.clientX,
        startY: event.clientY,
        turn,
        velocity: 0,
      }
    }

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current
      const stage = stageRef.current
      const turnElement = turnRef.current
      if (
        !drag ||
        !stage ||
        !turnElement ||
        event.pointerId !== drag.pointerId
      ) {
        return
      }

      const rect = stage.getBoundingClientRect()
      const now = performance.now()
      const sideMultiplier = drag.side === 'right' ? -1 : 1
      const pointerYRatio =
        rect.height > 0
          ? clamp((event.clientY - rect.top) / rect.height, 0, 1)
          : drag.pointerYRatio
      const directionalDelta = (event.clientX - drag.startX) * sideMultiplier
      const directionalMove = (event.clientX - drag.lastX) * sideMultiplier
      const elapsed = Math.max(now - drag.lastTime, 16)
      const progress = clamp(
        directionalDelta / (rect.width * 0.45) + 0.025,
        0.025,
        1,
      )

      drag.progress = progress
      drag.pointerYRatio = pointerYRatio
      drag.velocity = directionalMove / elapsed
      drag.lastX = event.clientX
      drag.lastTime = now
      applyTurnProgress(turnElement, {
        direction: drag.direction,
        durationMs: configuredDurationMs,
        ease: turnEase,
        progress,
        reducedMotion: prefersReducedMotion,
        reducedMotionDurationMs,
        side: drag.side,
        corner: drag.turn.corner,
        pointerYRatio,
        turnDegrees,
      })
    }

    const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current
      const stage = stageRef.current
      if (!drag || event.pointerId !== drag.pointerId) return

      if (stage?.hasPointerCapture?.(event.pointerId)) {
        stage.releasePointerCapture?.(event.pointerId)
      }

      const rect = stage?.getBoundingClientRect()
      const moveDistance = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY,
      )
      const isClick = moveDistance <= gestureConfig.clickDistance
      const dropZoneSize = rect ? rect.width * gestureConfig.dropZone : 0
      const isDroppedInTarget =
        !!rect &&
        (drag.side === 'right'
          ? event.clientX <= rect.left + dropZoneSize
          : event.clientX >= rect.right - dropZoneSize)
      const shouldComplete =
        isClick ||
        (isDroppedInTarget &&
          (drag.progress >= gestureConfig.dragThreshold ||
            drag.velocity >= gestureConfig.velocityThreshold))

      if (shouldComplete) {
        finishTurn(drag.turn)
      } else {
        cancelTurn(drag.turn)
      }
    }

    const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current
      const stage = stageRef.current
      if (!drag || event.pointerId !== drag.pointerId) return

      if (stage?.hasPointerCapture?.(event.pointerId)) {
        stage.releasePointerCapture?.(event.pointerId)
      }

      cancelTurn(drag.turn)
    }

    const previous = useCallback(() => {
      animateTurn('previous')
    }, [animateTurn])

    const next = useCallback(() => {
      animateTurn('next')
    }, [animateTurn])

    const goTo = useCallback(
      (targetPageIndex: number) => {
        const normalizedPage = normalizePageIndex(
          targetPageIndex,
          pageModelOptions,
        )
        if (normalizedPage === activePageIndex) return

        const nextDirection =
          normalizedPage > activePageIndex ? 'next' : 'previous'

        if (activeTurnRef.current) return

        commitPage(normalizedPage, nextDirection)
      },
      [activePageIndex, commitPage, pageModelOptions],
    )

    useImperativeHandle(ref, () => ({ next, previous, goTo }), [
      goTo,
      next,
      previous,
    ])

    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
      const forwardKey = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
      const backwardKey = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'

      if (event.key === backwardKey) {
        event.preventDefault()
        previous()
      }

      if (event.key === forwardKey) {
        event.preventDefault()
        next()
      }
    }

    const rootStyle = {
      '--paeji-width': typeof width === 'number' ? `${width}px` : width,
      '--paeji-height':
        typeof height === 'number' ? `${height}px` : (height ?? 'auto'),
      '--paeji-aspect-ratio': aspectRatio,
      '--paeji-duration': `${activeDurationMs}ms`,
      '--paeji-perspective': `${configuredPerspective}px`,
      '--paeji-depth-width': `${normalizedPageDepth.width}px`,
      '--paeji-depth-opacity': normalizedPageDepth.opacity,
      ...style,
    } as CSSProperties

    const rootClassNames = [
      'paeji-flipbook',
      classNames?.root,
      className,
    ]
      .filter(Boolean)
      .join(' ')
    const stageClassNames = ['paeji-flipbook__stage', classNames?.stage]
      .filter(Boolean)
      .join(' ')
    const controlsClassNames = [
      'paeji-flipbook__controls',
      classNames?.controls,
    ]
      .filter(Boolean)
      .join(' ')
    const turnClassNames = ['paeji-flipbook__turn', classNames?.turn]
      .filter(Boolean)
      .join(' ')
    const turnBackSide = activeTurn ? oppositeSide(activeTurn.side) : 'left'
    const visiblePageLabel =
      displayView.visiblePageIndexes.length > 0
        ? [...displayView.visiblePageIndexes]
            .sort((firstPage, secondPage) => firstPage - secondPage)
            .map((visiblePageIndex) => visiblePageIndex + 1)
            .join('-')
        : '0'

    return (
      <section
        aria-label={ariaLabel}
        className={rootClassNames}
        data-cover={
          displayView.isFrontCover
            ? 'front'
            : displayView.isBackCover
              ? 'back'
              : 'interior'
        }
        data-direction={direction}
        data-page-mode={resolvedPageMode}
        data-turn={activeTurn?.direction ?? 'idle'}
        data-turn-corner={activeTurn?.corner ?? 'none'}
        data-turn-side={activeTurn?.side ?? 'none'}
        onKeyDown={handleKeyDown}
        style={rootStyle}
        tabIndex={0}
      >
        <div
          className={stageClassNames}
          onPointerCancel={handlePointerCancel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={stageRef}
        >
          {normalizedPageDepth.enabled && boundedDepthState.left > 0 ? (
            <div
              aria-hidden="true"
              className="paeji-flipbook__depth paeji-flipbook__depth--left"
              style={
                {
                  '--paeji-depth-count': boundedDepthState.left,
                } as CSSProperties
              }
            />
          ) : null}
          {normalizedPageDepth.enabled && boundedDepthState.right > 0 ? (
            <div
              aria-hidden="true"
              className="paeji-flipbook__depth paeji-flipbook__depth--right"
              style={
                {
                  '--paeji-depth-count': boundedDepthState.right,
                } as CSSProperties
              }
            />
          ) : null}
          {(['left', 'right'] as const).map((side) => (
            <article
              aria-hidden="true"
              className={getPageClassName(
                'underlay',
                side,
                underlayView.slots[side].role,
                classNames?.page,
              )}
              data-page-index={underlayView.slots[side].pageIndex ?? undefined}
              data-page-role={underlayView.slots[side].role}
              key={`underlay-${side}`}
            >
              {getPageContent(pageList, underlayView.slots[side].pageIndex)}
            </article>
          ))}
          {(['left', 'right'] as const).map((side) => (
            <article
              className={getPageClassName(
                'source',
                side,
                displayView.slots[side].role,
                classNames?.page,
              )}
              data-page-index={displayView.slots[side].pageIndex ?? undefined}
              data-page-role={displayView.slots[side].role}
              key={`source-${side}`}
            >
              {getPageContent(pageList, displayView.slots[side].pageIndex)}
            </article>
          ))}
          <div
            className={turnClassNames}
            aria-hidden="true"
            ref={turnRef}
          >
            <div className="paeji-flipbook__turn-shadow" />
            <div className="paeji-flipbook__turn-face paeji-flipbook__turn-face--front">
              <div className="paeji-flipbook__turn-content">
                {getPageContent(
                  pageList,
                  displayView.slots[activeTurn?.side ?? 'right'].pageIndex,
                )}
              </div>
            </div>
            <div className="paeji-flipbook__turn-face paeji-flipbook__turn-face--back">
              <div className="paeji-flipbook__turn-content">
                {getPageContent(
                  pageList,
                  underlayView.slots[turnBackSide].pageIndex,
                )}
              </div>
            </div>
            <div className="paeji-flipbook__turn-crease" />
            <div className="paeji-flipbook__turn-curl" />
          </div>
        </div>

        {normalizedControls.visible ? (
          <div className={controlsClassNames}>
            <button type="button" onClick={previous} disabled={!canGoPrevious}>
              {normalizedControls.previousLabel}
            </button>
            <span aria-live="polite">
              {visiblePageLabel} / {pageList.length}
            </span>
            <button type="button" onClick={next} disabled={!canGoNext}>
              {normalizedControls.nextLabel}
            </button>
          </div>
        ) : null}
      </section>
    )
  },
)

Flipbook.displayName = 'Flipbook'

function getPageClassName(
  layer: 'source' | 'underlay',
  side: PageSide,
  role: string,
  className?: string,
) {
  return [
    'paeji-flipbook__page',
    `paeji-flipbook__page--${layer}`,
    `paeji-flipbook__page--${side}`,
    `paeji-flipbook__page--${role}`,
    className,
  ]
    .filter(Boolean)
    .join(' ')
}
