# Paeji

A React component library for flipbook-style pages with GSAP-powered page turns.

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
      pages={[
        <article>Cover</article>,
        <article>Chapter one</article>,
        <article>Chapter two</article>,
      ]}
    />
  )
}
```

You can also compose pages as children:

```tsx
<Flipbook defaultPageIndex={2} durationMs={900}>
  <article>Page one</article>
  <article>Page two</article>
</Flipbook>
```

## API

- `pages` or `children`: page content rendered in two-page spreads.
- `pageIndex` / `defaultPageIndex`: controlled or uncontrolled page state.
- `onPageChange`: receives the next page index and flip direction.
- `loop`: wraps navigation from the last spread to the first.
- `dragThreshold`: how far a dragged page must fold before it completes.
- `width`, `height`, `aspectRatio`, `durationMs`, `perspective`: animation and layout tuning.
- `ref`: exposes `next()`, `previous()`, and `goTo(pageIndex)`.

Dragging starts from either side of the book. A small drag begins the fold
without committing the turn; release before the threshold and the page settles
back into place.

## Development

```sh
pnpm dev
pnpm build
pnpm pack --dry-run
```
