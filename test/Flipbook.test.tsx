import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { gsap } from 'gsap'
import { createRef, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Flipbook, type FlipbookHandle } from '../src'

vi.mock('gsap', () => ({
  gsap: {
    killTweensOf: vi.fn(),
    set: vi.fn(),
    to: vi.fn(),
    utils: {
      clamp: (min: number, max: number, value: number) =>
        Math.min(Math.max(value, min), max),
    },
  },
}))

const pages = ['Cover', 'Page 2', 'Page 3', 'Page 4', 'Page 5', 'Back'].map(
  (page) => <div key={page}>{page}</div>,
)

function getFlipbook() {
  return screen.getByLabelText('Test flipbook')
}

describe('Flipbook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('renders an uncontrolled front cover and opens into the first spread', async () => {
    render(
      <Flipbook
        ariaLabel="Test flipbook"
        animation={{ durationMs: 0 }}
        pageMode="spread"
        pages={pages}
      />,
    )

    expect(getFlipbook()).toHaveAttribute('data-cover', 'front')
    expect(getFlipbook()).toHaveTextContent('1 / 6')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    await waitFor(() => {
      expect(getFlipbook()).toHaveAttribute('data-cover', 'interior')
      expect(getFlipbook()).toHaveTextContent('2-3 / 6')
    })
  })

  it('reports controlled page changes without mutating its own page', async () => {
    const onPageChange = vi.fn()

    render(
      <Flipbook
        ariaLabel="Test flipbook"
        animation={{ durationMs: 0 }}
        onPageChange={onPageChange}
        pageIndex={0}
        pageMode="spread"
        pages={pages}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    await waitFor(() => {
      expect(onPageChange).toHaveBeenCalledWith(1, 'next')
    })
    expect(getFlipbook()).toHaveAttribute('data-cover', 'front')
  })

  it('keeps the current page visible until the turn settles', async () => {
    render(
      <Flipbook
        ariaLabel="Test flipbook"
        animation={{ durationMs: 120 }}
        pageMode="spread"
        pages={pages}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(getFlipbook()).toHaveAttribute('data-turn', 'next')
    expect(getFlipbook()).toHaveTextContent('1 / 6')

    await waitFor(() => {
      expect(getFlipbook()).toHaveTextContent('2-3 / 6')
    })
  })

  it('treats a page press and release without drag as an auto flip', async () => {
    render(
      <Flipbook
        ariaLabel="Test flipbook"
        animation={{ durationMs: 0 }}
        pageMode="spread"
        pages={pages}
      />,
    )

    const stage = document.querySelector('.paeji-flipbook__stage')
    if (!stage) throw new Error('Missing flipbook stage')

    fireEvent.pointerDown(stage, {
      button: 0,
      clientX: 900,
      clientY: 300,
      pointerId: 1,
    })
    fireEvent.pointerUp(stage, {
      clientX: 903,
      clientY: 302,
      pointerId: 1,
    })

    await waitFor(() => {
      expect(getFlipbook()).toHaveTextContent('2-3 / 6')
    })
  })

  it('supports imperative navigation', async () => {
    const ref = createRef<FlipbookHandle>()

    render(
      <>
        <Flipbook
          ariaLabel="Test flipbook"
          animation={{ durationMs: 0 }}
          pageMode="spread"
          pages={pages}
          ref={ref}
        />
        <button type="button" onClick={() => ref.current?.goTo(3)}>
          Go
        </button>
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Go' }))

    await waitFor(() => {
      expect(getFlipbook()).toHaveTextContent('4-5 / 6')
    })
  })

  it('uses single-page mode when auto mode matches a narrow viewport', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    render(<Flipbook ariaLabel="Test flipbook" pages={pages} />)

    expect(getFlipbook()).toHaveAttribute('data-page-mode', 'single')
    expect(getFlipbook()).toHaveTextContent('1 / 6')
  })

  it('mirrors keyboard navigation in RTL mode', async () => {
    function ControlledFlipbook() {
      const [page, setPage] = useState(1)

      return (
        <Flipbook
          ariaLabel="Test flipbook"
          animation={{ durationMs: 0 }}
          direction="rtl"
          onPageChange={setPage}
          pageIndex={page}
          pageMode="spread"
          pages={pages}
        />
      )
    }

    render(<ControlledFlipbook />)

    fireEvent.keyDown(getFlipbook(), { key: 'ArrowLeft' })

    await waitFor(() => {
      expect(getFlipbook()).toHaveTextContent('4-5 / 6')
    })
  })

  it('completes and cancels drag turns based on threshold', async () => {
    render(
      <Flipbook
        ariaLabel="Test flipbook"
        animation={{ durationMs: 0 }}
        gestures={{ dragThreshold: 0.4, velocityThreshold: 1 }}
        pageMode="spread"
        pages={pages}
      />,
    )

    const stage = document.querySelector('.paeji-flipbook__stage')
    if (!stage) throw new Error('Missing flipbook stage')

    fireEvent.pointerDown(stage, { button: 0, clientX: 900, pointerId: 1 })
    fireEvent.pointerMove(stage, { clientX: 400, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 400, pointerId: 1 })

    await waitFor(() => {
      expect(getFlipbook()).toHaveTextContent('2-3 / 6')
    })

    fireEvent.pointerDown(stage, { button: 0, clientX: 100, pointerId: 2 })
    fireEvent.pointerMove(stage, { clientX: 120, pointerId: 2 })
    fireEvent.pointerUp(stage, { clientX: 120, pointerId: 2 })

    await waitFor(() => {
      expect(getFlipbook()).toHaveTextContent('2-3 / 6')
    })
  })

  it('cancels a drag that is not dropped in the opposite landing zone', async () => {
    render(
      <Flipbook
        ariaLabel="Test flipbook"
        animation={{ durationMs: 0 }}
        gestures={{ dragThreshold: 0.4, dropZone: 0.46, velocityThreshold: 1 }}
        pageMode="spread"
        pages={pages}
      />,
    )

    const stage = document.querySelector('.paeji-flipbook__stage')
    if (!stage) throw new Error('Missing flipbook stage')

    fireEvent.pointerDown(stage, {
      button: 0,
      clientX: 900,
      clientY: 300,
      pointerId: 1,
    })
    fireEvent.pointerMove(stage, {
      clientX: 500,
      clientY: 300,
      pointerId: 1,
    })
    fireEvent.pointerUp(stage, {
      clientX: 500,
      clientY: 300,
      pointerId: 1,
    })

    await waitFor(() => {
      expect(getFlipbook()).toHaveTextContent('1 / 6')
    })
  })

  it('drives drag progress through 3D GSAP transforms', () => {
    render(
      <Flipbook
        ariaLabel="Test flipbook"
        gestures={{ dragThreshold: 0.4, velocityThreshold: 1 }}
        pageMode="spread"
        pages={pages}
      />,
    )

    const stage = document.querySelector('.paeji-flipbook__stage')
    if (!stage) throw new Error('Missing flipbook stage')

    fireEvent.pointerDown(stage, { button: 0, clientX: 900, pointerId: 1 })
    fireEvent.pointerMove(stage, { clientX: 500, pointerId: 1 })

    const transformCall = vi
      .mocked(gsap.to)
      .mock.calls.find(([, vars]) => 'rotationY' in vars)

    expect(transformCall?.[1]).toEqual(
      expect.objectContaining({
        rotationY: expect.any(Number),
        rotationZ: expect.any(Number),
        scaleX: expect.any(Number),
        scaleY: expect.any(Number),
        x: expect.any(Number),
        z: expect.any(Number),
      }),
    )
    expect(transformCall?.[1].rotationY).toBeLessThan(0)
    expect(transformCall?.[1].z).toBeGreaterThan(0)

    const shadowCall = vi
      .mocked(gsap.to)
      .mock.calls.find(([, vars]) => '--paeji-cast-shadow' in vars)

    expect(shadowCall?.[1]).toEqual(
      expect.objectContaining({
        '--paeji-cast-shadow': expect.any(Number),
        '--paeji-underlay-opacity': expect.any(Number),
      }),
    )

    const peelCall = vi
      .mocked(gsap.to)
      .mock.calls.find(([, vars]) => '--paeji-fold-line' in vars)

    expect(peelCall?.[1]).toEqual(
      expect.objectContaining({
        '--paeji-fold-line': expect.any(Number),
        '--paeji-fold-line-angle': expect.any(Number),
        '--paeji-peel-size': expect.any(Number),
      }),
    )
  })

  it('does not move past boundaries when looping is disabled', () => {
    render(
      <Flipbook
        ariaLabel="Test flipbook"
        pageMode="spread"
        pages={pages}
      />,
    )

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
  })
})
