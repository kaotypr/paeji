import { gsap } from 'gsap'
import type { FlipDirection, PageSide } from './pageModel'

export type FlipCorner = 'top' | 'bottom'

export type FlipbookAnimationOptions = {
  durationMs?: number
  ease?: string
  perspective?: number
  degrees?: number
  reducedMotionDurationMs?: number
}

type ApplyTurnOptions = {
  direction: FlipDirection
  durationMs: number
  ease: string
  immediate?: boolean
  progress: number
  reducedMotion: boolean
  reducedMotionDurationMs: number
  side: PageSide
  corner: FlipCorner
  pointerYRatio?: number
  turnDegrees: number
}

export function resetTurnElement(
  element: HTMLElement,
  side: PageSide,
  _corner: FlipCorner = 'bottom',
) {
  const stageElement = element.parentElement

  gsap.killTweensOf(element)
  if (stageElement) gsap.killTweensOf(stageElement)

  gsap.set(element, {
    rotationY: 0,
    scaleX: 1,
    scaleY: 1,
    skewY: 0,
    x: 0,
    y: 0,
    z: 0,
    transformOrigin: `${side === 'left' ? 'right' : 'left'} center`,
    '--paeji-fold-shadow': 0,
    '--paeji-fold-highlight': 0.34,
    '--paeji-fold-corner': 0,
    '--paeji-fold-curl': 0,
    '--paeji-fold-line': 0,
    '--paeji-fold-line-angle': 0,
    '--paeji-fold-line-x': 0,
    '--paeji-fold-line-y': 50,
    '--paeji-peel-size': 0,
    '--paeji-peel-x': 0,
    '--paeji-peel-y': 0,
    '--paeji-turn-shade': 0,
  })

  if (stageElement) {
    gsap.set(stageElement, {
      '--paeji-cast-shadow': 0,
      '--paeji-source-turn-opacity': 1,
      '--paeji-underlay-opacity': 0,
    })
  }
}

export function applyTurnProgress(
  element: HTMLElement,
  {
    direction,
    durationMs,
    ease,
    immediate = true,
    progress,
    reducedMotion,
    reducedMotionDurationMs,
    side,
    corner,
    pointerYRatio,
    turnDegrees,
  }: ApplyTurnOptions,
) {
  const stageElement = element.parentElement
  const clampedProgress = gsap.utils.clamp(0, 1, progress)
  const sideMultiplier = side === 'right' ? -1 : 1
  const cornerMultiplier = corner === 'bottom' ? -1 : 1
  const yRatio = pointerYRatio ?? (corner === 'bottom' ? 0.86 : 0.14)
  const verticalLean = gsap.utils.clamp(-1, 1, (yRatio - 0.5) * 2)
  const rotation = sideMultiplier * turnDegrees * clampedProgress
  const foldAmount = Math.sin(clampedProgress * Math.PI)
  const earlyPeel = Math.sin(gsap.utils.clamp(0, 1, clampedProgress * 1.45) * Math.PI * 0.5)
  const scaleX = 1 - foldAmount * 0.018
  const scaleY = 1 + foldAmount * 0.006
  const skewY = sideMultiplier * cornerMultiplier * foldAmount * 2.2
  const rotationZ =
    sideMultiplier * cornerMultiplier * (0.7 + Math.abs(verticalLean) * 0.9) * foldAmount
  const shadowOpacity = Math.max(earlyPeel * 0.12, foldAmount * 0.36)
  const highlightOpacity = (1 - Math.abs(clampedProgress - 0.28)) * 0.14
  const curl = earlyPeel * (8 + foldAmount * 18)
  const lift = foldAmount * 24 + earlyPeel * 4
  const travel = sideMultiplier * (foldAmount * 10 + clampedProgress * 3)
  const verticalTravel = cornerMultiplier * foldAmount * (4 + Math.abs(verticalLean) * 4)
  const turnShade = foldAmount * 0.28 + earlyPeel * 0.06
  const underlayOpacity = gsap.utils.clamp(0, 1, (clampedProgress - 0.66) / 0.24)
  const sourceOpacity = gsap.utils.clamp(0.86, 1, 1 - clampedProgress / 4)
  const foldLine = earlyPeel * (0.2 + foldAmount * 0.42)
  const cornerOpacity = Math.max(foldAmount, foldLine * 0.82)
  const foldLineAngle = sideMultiplier * cornerMultiplier * (24 + clampedProgress * 22)
  const foldLineX = side === 'right'
    ? 100 - earlyPeel * 44 - clampedProgress * 8
    : earlyPeel * 44 + clampedProgress * 8
  const foldLineY = corner === 'bottom'
    ? 100 - earlyPeel * 30 - Math.abs(verticalLean) * 8
    : earlyPeel * 30 + Math.abs(verticalLean) * 8
  const peelSize = earlyPeel * (22 + foldAmount * 58)
  const peelX = side === 'right' ? -curl : curl
  const peelY = cornerMultiplier * curl * 0.72
  const duration = immediate
    ? 0
    : (reducedMotion ? reducedMotionDurationMs : durationMs) / 1000

  gsap.to(element, {
    rotationY: rotation,
    rotationZ,
    scaleX,
    scaleY,
    skewY,
    x: travel,
    y: verticalTravel,
    z: lift,
    duration,
    ease,
    overwrite: 'auto',
  })
  gsap.to(element, {
    '--paeji-fold-shadow': shadowOpacity,
    '--paeji-fold-highlight': highlightOpacity,
    '--paeji-fold-corner': cornerOpacity,
    '--paeji-fold-curl':
      direction === 'next' ? sideMultiplier * curl : -sideMultiplier * curl,
    '--paeji-fold-line': foldLine,
    '--paeji-fold-line-angle': foldLineAngle,
    '--paeji-fold-line-x': foldLineX,
    '--paeji-fold-line-y': foldLineY,
    '--paeji-peel-size': peelSize,
    '--paeji-peel-x': peelX,
    '--paeji-peel-y': peelY,
    '--paeji-turn-shade': turnShade,
    duration,
    ease,
    overwrite: 'auto',
  })
  if (stageElement) {
    gsap.to(stageElement, {
      '--paeji-cast-shadow': foldAmount,
      '--paeji-source-turn-opacity': sourceOpacity,
      '--paeji-underlay-opacity': underlayOpacity,
      duration,
      ease,
      overwrite: 'auto',
    })
  }
}
