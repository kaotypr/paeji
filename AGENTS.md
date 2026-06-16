# Repository Guidelines

## Project Structure & Module Organization

Paeji is a React component library for GSAP-powered flipbook interactions. The public package entry is `src/index.ts`, which exports the main `Flipbook` component and types from `src/Flipbook.tsx`. Shared library styles live in `src/styles.css` and are copied to `dist/paeji.css` during builds. Demo-only code is isolated in `src/demo/`; it is excluded from declaration output. Static demo assets belong in `src/assets/` or `public/` when needed by Vite.

## Build, Test, and Development Commands

Use pnpm for this repository.

- `pnpm dev`: start the Vite dev server for local demo work.
- `pnpm build`: build the library bundle, generate TypeScript declarations, and copy package CSS into `dist/`.
- `pnpm preview`: serve the built output locally.
- `pnpm pack --dry-run`: inspect the package contents before publishing.

There is no configured test script yet. For behavioral changes, at minimum run `pnpm build` and manually exercise the demo via `pnpm dev`.

## Coding Style & Naming Conventions

Use TypeScript and React function components. Follow the existing style: two-space indentation, single quotes, no semicolons, named exports for public API, and explicit exported types such as `FlipbookProps` or `FlipbookHandle`. Keep reusable library logic in `src/` and avoid importing demo files from package code. Preserve peer dependency boundaries: React, React DOM, and GSAP should remain externalized in `vite.config.ts`.

## Testing Guidelines

No test framework is currently installed. When adding tests, prefer colocated component tests or a dedicated `src/**/*.test.tsx` pattern, and add the matching `pnpm test` script. Cover controlled and uncontrolled page state, drag thresholds, keyboard navigation, looping, and imperative ref methods. Animation-sensitive tests should assert state and DOM attributes rather than brittle frame-by-frame motion.

## Commit & Pull Request Guidelines

Recent history uses short, imperative commit messages such as `Add GSAP skills documentation`. Keep commits focused and describe the user-visible change. Pull requests should include a concise summary, validation commands run, screenshots or screen recordings for interaction changes, and any API or package export impact.

## Agent-Specific Instructions

Before editing, inspect the relevant source and preserve unrelated local work. Keep changes scoped to the library surface, demo surface, or build configuration that the task actually touches.
