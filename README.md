# Paeji

A React component library for responsive flipbook-style pages with GSAP-powered
page turns, cover-aware spreads, and composable controls.

## Install

```sh
pnpm add paeji
```

## Usage

```tsx
import { Flipbook } from 'paeji'
import 'paeji/styles.css'

export function Book() {
  return (
    <Flipbook
      coverMode="front-back"
      pageMode="auto"
      pages={[
        <article>Cover</article>,
        <article>Chapter one</article>,
        <article>Chapter two</article>,
        <article>Back cover</article>,
      ]}
    />
  )
}
```

You can also compose pages as children:

```tsx
<Flipbook
  animation={{ durationMs: 900, perspective: 2200 }}
  defaultPageIndex={1}
  gestures={{ dragThreshold: 0.36 }}
  pageDepth={{ max: 10, width: 28 }}
>
  <article>Page one</article>
  <article>Page two</article>
</Flipbook>
```

## API

- `pages` or `children`: page content rendered as covers, single pages, or spreads.
- `pageIndex` / `defaultPageIndex`: controlled or uncontrolled view state.
- `onPageChange`: receives the next page index and flip direction.
- `loop`: wraps navigation from the last view to the first.
- `pageMode`: `auto`, `single`, or `spread`; `auto` collapses at narrow widths.
- `coverMode`: `front-back` gives the first and last pages single-cover states.
- `direction`: `ltr` or `rtl` for mirrored reading order and keyboard behavior.
- `animation`: duration, easing, perspective, turn degrees, and reduced-motion duration.
- `gestures`: drag enablement, click distance, drop zone, completion threshold, and velocity threshold.
- `controls`: show, hide, or relabel the minimal built-in controls.
- `pageDepth`: show, hide, or tune the stacked paper depth behind visible pages.
- `classNames`: slot class names for root, stage, pages, turn layer, and controls.
- `width`, `height`, `aspectRatio`, `durationMs`, `perspective`, `dragThreshold`: layout tuning and compatibility shorthands.
- `ref`: exposes `next()`, `previous()`, and `goTo(pageIndex)`.

Clicking a turnable page starts an automatic page turn. Dragging starts from
either side of the book; a real drag must be dropped into the opposite landing
zone to complete, otherwise the page settles back into place.
`prefers-reduced-motion` is respected automatically.

## Development

```sh
pnpm dev
pnpm test
pnpm build
pnpm pack --dry-run
```
