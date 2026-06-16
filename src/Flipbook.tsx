import {
  Children,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  forwardRef,
  useLayoutEffect,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { gsap } from 'gsap'

export type FlipDirection = 'next' | 'previous'

export type FlipbookHandle = {
  next: () => void
  previous: () => void
  goTo: (pageIndex: number) => void
}

export type FlipbookProps = {
  pages?: ReactNode[]
  children?: ReactNode
  pageIndex?: number
  defaultPageIndex?: number
  onPageChange?: (pageIndex: number, direction: FlipDirection) => void
  loop?: boolean
  className?: string
  style?: CSSProperties
  width?: number | string
  height?: number | string
  aspectRatio?: string
  durationMs?: number
  perspective?: number
  dragThreshold?: number
  ariaLabel?: string
}

const EMPTY_PAGE = <div aria-hidden="true" />
const TURN_EASE = 'power3.out'

type TurnPhase = 'dragging' | 'programmatic' | 'settling' | 'cancelling'

type TurnState = {
  direction: FlipDirection
  fromStart: number
  toStart: number
  phase: TurnPhase
}

type DragState = {
  direction: FlipDirection
  fromStart: number
  toStart: number
  pointerId: number
  startX: number
  lastX: number
  lastTime: number
  velocity: number
  progress: number
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function toPageStart(pageIndex: number) {
  return Math.max(0, Math.floor(pageIndex / 2) * 2)
}

function getPageContent(pages: ReactNode[], index: number) {
  return index >= 0 && index < pages.length ? pages[index] : EMPTY_PAGE
}

function getWrappedSpreadStart(pageIndex: number, pageCount: number) {
  if (pageCount <= 0) return 0

  const lastSpreadStart = toPageStart(pageCount - 1)
  const spreadCount = lastSpreadStart / 2 + 1
  const requestedSpread = Math.floor(pageIndex / 2)
  const wrappedSpread =
    ((requestedSpread % spreadCount) + spreadCount) % spreadCount

  return wrappedSpread * 2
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
      className,
      style,
      width = 'min(92vw, 900px)',
      height,
      aspectRatio = '3 / 2',
      durationMs = 720,
      perspective = 1800,
      dragThreshold = 0.42,
      ariaLabel = 'Flipbook',
    },
    ref,
  ) => {
    const stageRef = useRef<HTMLDivElement>(null)
    const turnRef = useRef<HTMLDivElement>(null)
    const dragStateRef = useRef<DragState | null>(null)
    const activeTurnRef = useRef<TurnState | null>(null)
    const activeTurnKeyRef = useRef<string | null>(null)
    const pageList = useMemo(
      () => pages ?? Children.toArray(children),
      [children, pages],
    )
    const lastPageIndex = Math.max(pageList.length - 1, 0)
    const isControlled = pageIndex !== undefined
    const [internalPageIndex, setInternalPageIndex] = useState(() =>
      clamp(defaultPageIndex, 0, lastPageIndex),
    )
    const [activeTurn, setActiveTurn] = useState<TurnState | null>(null)

    const activePageIndex = clamp(
      isControlled ? pageIndex : internalPageIndex,
      0,
      lastPageIndex,
    )
    const spreadStart = toPageStart(activePageIndex)
    const hasPages = pageList.length > 0
    const canGoPrevious = loop || spreadStart > 0
    const canGoNext = loop || spreadStart + 2 <= lastPageIndex
    const displaySpreadStart = activeTurn?.toStart ?? spreadStart
    const turnContent =
      activeTurn?.direction === 'previous'
        ? getPageContent(pageList, activeTurn.fromStart)
        : getPageContent(pageList, (activeTurn?.fromStart ?? spreadStart) + 1)

    activeTurnRef.current = activeTurn

    const getTargetSpread = useCallback(
      (nextPageIndex: number) => {
        if (!hasPages) return spreadStart

        return loop
          ? getWrappedSpreadStart(nextPageIndex, pageList.length)
          : toPageStart(clamp(nextPageIndex, 0, lastPageIndex))
      },
      [hasPages, lastPageIndex, loop, pageList.length, spreadStart],
    )

    const applyTurnProgress = useCallback(
      (progress: number, direction: FlipDirection, immediate = true) => {
        const turnElement = turnRef.current
        if (!turnElement) return

        const clampedProgress = clamp(progress, 0, 1)
        const rotation =
          direction === 'next'
            ? -178 * clampedProgress
            : 178 * clampedProgress
        const scaleX = 1 - Math.sin(clampedProgress * Math.PI) * 0.045
        const skewY =
          (direction === 'next' ? -1 : 1) *
          Math.sin(clampedProgress * Math.PI) *
          2.4
        const shadowOpacity = Math.sin(clampedProgress * Math.PI) * 0.46
        const highlightOpacity = Math.max(0, 1 - clampedProgress) * 0.34
        const duration = immediate ? 0 : durationMs / 1000

        gsap.to(turnElement, {
          rotateY: rotation,
          scaleX,
          skewY,
          duration,
          ease: TURN_EASE,
        })
        gsap.to(turnElement, {
          '--paeji-fold-shadow': shadowOpacity,
          '--paeji-fold-highlight': highlightOpacity,
          duration,
          ease: TURN_EASE,
        })
      },
      [durationMs],
    )

    const finishTurn = useCallback(
      (turn: TurnState) => {
        if (!hasPages) return

        const settlingTurn = { ...turn, phase: 'settling' } satisfies TurnState
        activeTurnRef.current = settlingTurn
        setActiveTurn(settlingTurn)
        applyTurnProgress(1, turn.direction, false)
        window.setTimeout(() => {
          if (!isControlled) {
            setInternalPageIndex(turn.toStart)
          }

          onPageChange?.(turn.toStart, turn.direction)
          dragStateRef.current = null
          activeTurnRef.current = null
          setActiveTurn(null)
        }, durationMs)
      },
      [applyTurnProgress, durationMs, hasPages, isControlled, onPageChange],
    )

    const cancelTurn = useCallback(
      (turn: TurnState) => {
        const cancellingTurn = {
          ...turn,
          phase: 'cancelling',
        } satisfies TurnState
        activeTurnRef.current = cancellingTurn
        setActiveTurn(cancellingTurn)
        applyTurnProgress(0, turn.direction, false)
        window.setTimeout(() => {
          dragStateRef.current = null
          activeTurnRef.current = null
          setActiveTurn(null)
        }, durationMs)
      },
      [applyTurnProgress, durationMs],
    )

    const beginTurn = useCallback(
      (direction: FlipDirection, phase: TurnPhase) => {
        if (!hasPages || activeTurnRef.current) return null

        const targetSpread = getTargetSpread(
          direction === 'next' ? spreadStart + 2 : spreadStart - 2,
        )

        if (targetSpread === spreadStart) return null

        const nextTurn = {
          direction,
          fromStart: spreadStart,
          toStart: targetSpread,
          phase,
        }

        activeTurnRef.current = nextTurn
        setActiveTurn(nextTurn)
        return nextTurn
      },
      [getTargetSpread, hasPages, spreadStart],
    )

    const animateTurn = useCallback(
      (direction: FlipDirection) => {
        const turn = beginTurn(direction, 'programmatic')
        if (!turn) return

        window.requestAnimationFrame(() => finishTurn(turn))
      },
      [beginTurn, finishTurn],
    )

    useLayoutEffect(() => {
      const turnElement = turnRef.current
      if (!turnElement || !activeTurn) {
        activeTurnKeyRef.current = null
        return
      }

      const turnKey = `${activeTurn.direction}:${activeTurn.fromStart}:${activeTurn.toStart}`
      const isNewTurn = activeTurnKeyRef.current !== turnKey
      activeTurnKeyRef.current = turnKey

      if (!isNewTurn) return

      gsap.killTweensOf(turnElement)
      gsap.set(turnElement, {
        rotateY: 0,
        scaleX: 1,
        skewY: 0,
        transformOrigin:
          activeTurn?.direction === 'previous' ? 'right center' : 'left center',
        '--paeji-fold-shadow': 0,
        '--paeji-fold-highlight': 0.34,
      })

      if (activeTurn?.phase === 'dragging') {
        applyTurnProgress(0.025, activeTurn.direction)
      }
    }, [activeTurn, applyTurnProgress])

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || !hasPages || activeTurnRef.current) return

      const stage = stageRef.current
      if (!stage) return

      const rect = stage.getBoundingClientRect()
      const pointerRatio = (event.clientX - rect.left) / rect.width
      const direction: FlipDirection = pointerRatio < 0.5 ? 'previous' : 'next'
      const canTurn = direction === 'previous' ? canGoPrevious : canGoNext

      if (!canTurn) return

      const turn = beginTurn(direction, 'dragging')
      if (!turn) return

      event.preventDefault()
      stage.setPointerCapture(event.pointerId)
      dragStateRef.current = {
        direction,
        fromStart: turn.fromStart,
        toStart: turn.toStart,
        pointerId: event.pointerId,
        startX: event.clientX,
        lastX: event.clientX,
        lastTime: performance.now(),
        velocity: 0,
        progress: 0.025,
      }
    }

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current
      const stage = stageRef.current
      if (!drag || !stage || event.pointerId !== drag.pointerId) return

      const rect = stage.getBoundingClientRect()
      const now = performance.now()
      const directionalDelta =
        drag.direction === 'next'
          ? drag.startX - event.clientX
          : event.clientX - drag.startX
      const progress = clamp(
        directionalDelta / (rect.width * 0.45) + 0.025,
        0.025,
        1,
      )
      const directionalMove =
        drag.direction === 'next'
          ? drag.lastX - event.clientX
          : event.clientX - drag.lastX
      const elapsed = Math.max(now - drag.lastTime, 16)

      drag.progress = progress
      drag.velocity = directionalMove / elapsed
      drag.lastX = event.clientX
      drag.lastTime = now
      applyTurnProgress(progress, drag.direction)
    }

    const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current
      const stage = stageRef.current
      if (!drag || event.pointerId !== drag.pointerId) return

      if (stage?.hasPointerCapture(event.pointerId)) {
        stage.releasePointerCapture(event.pointerId)
      }

      const turn = {
        direction: drag.direction,
        fromStart: drag.fromStart,
        toStart: drag.toStart,
        phase: 'settling',
      } satisfies TurnState
      const shouldComplete =
        drag.progress >= dragThreshold || drag.velocity >= 0.045

      if (shouldComplete) {
        finishTurn(turn)
      } else {
        cancelTurn(turn)
      }
    }

    const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current
      const stage = stageRef.current
      if (!drag || event.pointerId !== drag.pointerId) return

      if (stage?.hasPointerCapture(event.pointerId)) {
        stage.releasePointerCapture(event.pointerId)
      }

      cancelTurn({
        direction: drag.direction,
        fromStart: drag.fromStart,
        toStart: drag.toStart,
        phase: 'cancelling',
      })
    }

    const commitPage = useCallback(
      (nextPageIndex: number, direction: FlipDirection) => {
        if (!hasPages) return

        const normalizedPage = getTargetSpread(nextPageIndex)
        if (normalizedPage === spreadStart) return

        if (!isControlled) {
          setInternalPageIndex(normalizedPage)
        }

        onPageChange?.(normalizedPage, direction)
      },
      [
        getTargetSpread,
        hasPages,
        isControlled,
        onPageChange,
        spreadStart,
      ],
    )

    const previous = useCallback(() => {
      animateTurn('previous')
    }, [animateTurn])

    const next = useCallback(() => {
      animateTurn('next')
    }, [animateTurn])

    const goTo = useCallback(
      (targetPageIndex: number) => {
        const normalizedPage = toPageStart(targetPageIndex)
        const direction = normalizedPage > spreadStart ? 'next' : 'previous'
        commitPage(normalizedPage, direction)
      },
      [commitPage, spreadStart],
    )

    useImperativeHandle(ref, () => ({ next, previous, goTo }), [
      goTo,
      next,
      previous,
    ])

    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        previous()
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault()
        next()
      }
    }

    const rootStyle = {
      '--paeji-width': typeof width === 'number' ? `${width}px` : width,
      '--paeji-height':
        typeof height === 'number' ? `${height}px` : (height ?? 'auto'),
      '--paeji-aspect-ratio': aspectRatio,
      '--paeji-duration': `${durationMs}ms`,
      '--paeji-perspective': `${perspective}px`,
      ...style,
    } as CSSProperties

    const classNames = ['paeji-flipbook', className].filter(Boolean).join(' ')

    return (
      <section
        aria-label={ariaLabel}
        className={classNames}
        data-turn={activeTurn?.direction ?? 'idle'}
        onKeyDown={handleKeyDown}
        style={rootStyle}
        tabIndex={0}
      >
        <div
          className="paeji-flipbook__stage"
          onPointerCancel={handlePointerCancel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={stageRef}
        >
          <article className="paeji-flipbook__page paeji-flipbook__page--left">
            {getPageContent(pageList, displaySpreadStart)}
          </article>
          <article className="paeji-flipbook__page paeji-flipbook__page--right">
            {getPageContent(pageList, displaySpreadStart + 1)}
          </article>
          <div
            className="paeji-flipbook__turn"
            aria-hidden="true"
            ref={turnRef}
          >
            <div className="paeji-flipbook__turn-content">{turnContent}</div>
          </div>
        </div>

        <div className="paeji-flipbook__controls">
          <button type="button" onClick={previous} disabled={!canGoPrevious}>
            Previous
          </button>
          <span aria-live="polite">
            {hasPages ? spreadStart + 1 : 0} / {pageList.length}
          </span>
          <button type="button" onClick={next} disabled={!canGoNext}>
            Next
          </button>
        </div>
      </section>
    )
  },
)

Flipbook.displayName = 'Flipbook'
