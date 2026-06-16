import { useRef } from 'react'
import { Flipbook, type FlipbookHandle } from '../index'
import '../styles.css'
import './demo.css'

const pages = [
  {
    kicker: 'Chapter 01',
    title: 'A page turn with weight',
    body: 'Paeji gives React apps a book surface with keyboard navigation, imperative controls, and animation defaults that feel deliberate.',
  },
  {
    kicker: 'API',
    title: 'Pass pages as data or children',
    body: 'Use the pages prop for generated content, or compose page nodes directly as children when layout needs a stronger hand.',
  },
  {
    kicker: 'Control',
    title: 'Own the state when needed',
    body: 'The component works uncontrolled by default and exposes pageIndex, onPageChange, and a ref API for product flows.',
  },
  {
    kicker: 'Motion',
    title: 'Tunable animation primitives',
    body: 'Duration, perspective, dimensions, and styling hooks are surfaced so each flipbook can match its surrounding interface.',
  },
  {
    kicker: 'Next',
    title: 'Ready for richer gestures',
    body: 'This foundation leaves clear room for drag progress, shadows, sound, custom page renderers, and virtualization later.',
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
        ariaLabel="Paeji product demo flipbook"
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
