# React Compiler vs. Manual `memo` on Lists — Minimal Example

## Background

Inspired by samesystem/samesystem PR #33122 ("Uncouple the rest of cell renderers from `stickyTableGrid` context"). The PR wrapped cell renderer components with `React.memo` and refactored props from indices to direct object references. The author claims:

> When the compiler memoizes things, it memoizes the component's *return value*, not the component itself. In lists, with manual `memo`, each item checks if its props changed — so when the list changes, only added/changed items re-render. With the compiler, it checks whether the whole list changed; if yes, it re-renders the whole list. Manual `memo` is still very relevant here.

This spec describes a minimal playground example that illustrates the claim so we can see the behavior firsthand.

## Goal

Build a side-by-side comparison where one list of items uses only the React Compiler, and the other adds `React.memo` on top. By interacting with two controls (a parent counter and an "add item" button), the user can see which items actually re-render in each configuration.

The example is for understanding, not benchmarking. If observed behavior contradicts the claim, that is a useful outcome too.

## Scope

In scope:
- Wiring `babel-plugin-react-compiler` into the existing Vite + React 19 playground.
- A single `MemoDemo` page with two parallel item lists and two control buttons.
- Per-item render counters (option A from brainstorming: `useRef` displayed in-item).
- A small build-output check to confirm the compiler actually ran.

Out of scope:
- Performance measurement, React DevTools Profiler integration, automated tests, virtualization, or mimicking the PR's exact layout.

## Architecture

Single page, three components, plain CSS.

```
App
└── MemoDemo               // owns count, items; renders controls + two panels
    ├── Controls           // "Increment counter" and "Add item" buttons
    ├── ItemList mode="compiler"   // renders CompilerItem
    └── ItemList mode="memo"       // renders MemoItem
        └── (CompilerItem | MemoItem) per item
```

### Components

- **`MemoDemo`** — Holds `count: number` and `items: { id: string; label: string }[]`. Renders the two control buttons and two `ItemList` panels side-by-side. Initial `items` length: 5.
- **`ItemList({ items, mode })`** — Maps `items` to either `<CompilerItem item={item} />` or `<MemoItem item={item} />` based on `mode`. Uses `item.id` as key.
- **`CompilerItem({ item })`** — Function component. Mutates a `useRef` counter on every render and renders `<li>{item.label} — renders: {count}</li>`. No `React.memo`.
- **`MemoItem`** — `React.memo(CompilerItem)` (same body, just wrapped). Default shallow comparison.

### State and interactions

- **Increment counter** — `setCount(c => c + 1)`. Parent re-renders; `items` reference unchanged.
- **Add item** — `setItems(prev => [...prev, { id: crypto.randomUUID(), label: 'Item ' + (prev.length + 1) }])`. New array; existing item object references preserved.

### Render counters

Each item maintains its own counter via:

```ts
const renders = useRef(0);
renders.current += 1;
```

The counter is read inside JSX as `{renders.current}`. This is intentionally an impure-looking pattern — see "Risks" below for why it should be safe here.

## File changes

- **`vite.config.ts`** — Add `babel-plugin-react-compiler` to the react plugin's babel config:
  ```ts
  plugins: [react({ babel: { plugins: ['babel-plugin-react-compiler'] } })],
  ```
- **`package.json`** — Add `babel-plugin-react-compiler` to `devDependencies`. (Version selection happens during implementation; pin to the latest stable on npm at install time.)
- **`src/App.tsx`** — Replace placeholder content with `<MemoDemo />`.
- **`src/MemoDemo.tsx`** (new) — Parent component, controls, and the two list panels.
- **`src/index.css`** — Light styling: two-column grid, clear column headings, visible item rows.

## Expected observations (hypothesis)

These are the predictions we want the example to test. Either result is informative.

1. **Click "Increment counter":** On both columns, item render counters likely stay flat. The compiler should memoize the `.map()` output in `ItemList` because `items` did not change. If counters tick up in the compiler-only column, the claim is stronger than we thought.
2. **Click "Add item":**
   - Left column (compiler only): every existing item's counter ticks up by 1, plus the new item renders once.
   - Right column (compiler + `memo`): only the new item renders; existing items stay flat.

## Compiler verification

Without proof the compiler ran, the demo proves nothing. Two checks:

1. **Build-output grep:** After `npm run build`, search `dist/` for `useMemoCache` or the `c[<n>]` cache pattern. Document the exact grep in the implementation plan.
2. **In-page indicator:** Print one `console.log('compiler check:', ...)` at module load in `MemoDemo.tsx` that inspects whether the compiled output of the module contains compiler-internal cache calls. Concretely: log `MemoDemo.toString()` and let the developer eyeball it once in the browser console. If a static UI badge is wanted, it can be added later — for a one-off playground this console check is sufficient.

## Risks and open questions

- **`useRef` mutation in render body and the compiler.** The compiler treats refs as mutable and does not memoize through them, but it may still flag the pattern in dev warnings. If the in-render mutation interferes with observation, fall back to incrementing inside a `useEffect(() => { renders.current += 1; })` and displaying it on the next render — accepting that we see the value with one-render lag.
- **JSX identity short-circuit.** Even without `React.memo`, the compiler's intra-component cache returns the same JSX reference when props are unchanged. React may bail out of subtree reconciliation when an element reference is identical to the previous render. If so, the compiler-only column may also avoid re-rendering existing items on "Add item" — directly contradicting the claim. This is exactly what the example should reveal.
- **Compiler plugin availability.** `babel-plugin-react-compiler` must be installed from npm at a version compatible with React 19. Implementation should verify the install before wiring it into `vite.config.ts`.
- **Not a git repository.** The playground directory is not initialized as git. The brainstorming skill normally asks to commit the spec; we will skip the commit step unless the user wants to `git init`.

## Success criteria

- `npm run dev` serves the page; both columns render.
- Both buttons work and update the visible render counts.
- Build output contains compiler-generated cache code (verified by grep).
- The user can articulate, after using the demo, whether the PR author's claim holds in this minimal setting.
