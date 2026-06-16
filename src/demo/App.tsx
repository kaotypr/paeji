import { useRef } from 'react'
import { Flipbook, type FlipbookHandle } from '../index'
import '../styles.css'
import './demo.css'

const pages = [
  {
    kicker: 'Cover',
    title: 'Paeji',
    body: 'A responsive React flipbook primitive with cover-aware page turns.',
  },
  {
    kicker: 'Chapter 01',
    title: 'A page turn with weight',
    body: 'GSAP drives the turn layer while React owns the page model and public state.',
  },
  {
    kicker: 'Control',
    title: 'Covers behave like covers',
    body: 'The first page opens alone, interior pages become spreads, and the back cover closes alone.',
  },
  {
    kicker: 'Responsive',
    title: 'Single page when space is tight',
    body: 'Auto mode keeps the desktop book spread and collapses to one page on narrow screens.',
  },
  {
    kicker: 'API',
    title: 'Bring your own reader shell',
    body: 'Use the built-in controls or hide them and drive navigation with refs and external UI.',
  },
  {
    kicker: 'Back',
    title: 'Ready for product surfaces',
    body: 'Page depth, drag thresholds, direction, and animation knobs are exposed without turning Paeji into a hosted reader.',
  },
]

export function App() {
  const flipbookRef = useRef<FlipbookHandle>(null)

  return (
    <main className="demo-shell">
      <section className="demo-intro" aria-labelledby="demo-title">
        <p>Paeji</p>
        <h1 id="demo-title">React flipbook component library</h1>
      </section>

      <Flipbook
        ref={flipbookRef}
        animation={{ durationMs: 1180, ease: 'power2.out', perspective: 2400 }}
        ariaLabel="Paeji product demo flipbook"
        gestures={{ dragThreshold: 0.36 }}
        pageDepth={{ max: 12, width: 30 }}
        pages={pages.map((page) => (
          <section className="demo-page" key={page.title}>
            <p>{page.kicker}</p>
            <h2>{page.title}</h2>
            <span>{page.body}</span>
          </section>
        ))}
      />

      <div className="demo-actions" aria-label="External flipbook controls">
        <button type="button" onClick={() => flipbookRef.current?.previous()}>
          Previous spread
        </button>
        <button type="button" onClick={() => flipbookRef.current?.next()}>
          Next spread
        </button>
      </div>
    </main>
  )
}
