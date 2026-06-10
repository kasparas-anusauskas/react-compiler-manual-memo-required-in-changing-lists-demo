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

Single page. Bias toward developer clarity over polish: no abstractions, minimal CSS (just enough for side-by-side layout), and the code in `MemoDemo` should map 1:1 to what is visible on screen.

```
App
└── MemoDemo               // owns count, items; inlines three .map() panels
    ├── two control buttons
    ├── panel 1: items.map(item => <BaselineItem ... />)
    ├── panel 2: items.map(item => <CompilerItem ... />)
    └── panel 3: items.map(item => <MemoItem ... />)
```

No `ItemList` wrapper. The three `.map()` calls are repeated inline so the reader can scan `MemoDemo.tsx` top-to-bottom and see exactly what each visible panel is rendering. The repetition is intentional.

### Components

- **`MemoDemo`** — Holds `count: number` and `items: { id: string; label: string }[]`. Renders the two control buttons and three lists side-by-side. Initial `items` length: 5.
- **`BaselineItem({ item })`** — Lives in its own file `src/BaselineItem.tsx`. The first line of the file is the string directive `"use no memo";`, which tells the React Compiler to skip the entire file. Pure React: no compiler memoization, no `React.memo` wrapper.
- **`CompilerItem({ item })`** — Defined in `src/MemoDemo.tsx`. Same body as `BaselineItem` but the compiler runs on it. No `React.memo`.
- **`MemoItem`** — `React.memo(CompilerItem)`, also in `src/MemoDemo.tsx`. Default shallow comparison. Compiler also runs on the inner component.

### Why three columns

We want a guaranteed escape hatch so we know which mechanism is doing what. The `"use no memo";` directive is the React Compiler's documented per-file opt-out, so `BaselineItem` is a true control: no compiler, no memo. With this, the three columns answer three different questions:

- Baseline vs. compiler: what does the React Compiler alone contribute?
- Compiler vs. compiler + memo: what does manual `memo` add on top (the PR's question)?
- Baseline vs. compiler + memo: net effect of the PR's approach vs. pure React.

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
- **`src/BaselineItem.tsx`** (new) — `BaselineItem` component. First line: `"use no memo";` directive.
- **`src/MemoDemo.tsx`** (new) — `CompilerItem`, `MemoItem`, and the `MemoDemo` parent. Three inline `.map()` panels — no `ItemList` abstraction.
- **`src/index.css`** — Left untouched. All layout styling is inline (a single `display: flex` on the panels container; everything else uses native element defaults).

## Expected observations (hypothesis)

These are the predictions we want the example to test. Either result is informative.

1. **Click "Increment counter":**
   - Baseline: every existing item's counter ticks up by 1 (no memoization at all).
   - Compiler only: counters stay flat — the compiler memoizes the inline `.map()` because `items` didn't change.
   - Compiler + memo: counters stay flat — same reason, plus `memo` would have caught it too.
2. **Click "Add item":**
   - Baseline: every existing item's counter ticks up by 1, plus the new item renders once.
   - Compiler only: the `items` reference changed, so the compiler re-runs `.map()` and creates new JSX for every item. Existing item function bodies are still entered. Whether their render counters tick up depends on whether the compiler's intra-component cache plus React's reconciliation actually skip rendering — this is the open question the demo answers.
   - Compiler + memo: only the new item renders; existing items stay flat (the PR's predicted behavior).

## Compiler verification

Without proof the compiler ran, the demo proves nothing. After `npm run build`:

- Confirm the compiled output contains compiler cache markers (`useMemoCache` or `react/compiler-runtime` import). Exact grep documented in the implementation plan.
- Confirm `BaselineItem.tsx`'s compiled form does **not** contain those markers, proving the `"use no memo"` directive worked.

Both checks are scripted in the plan. No in-page badge or console probe — those would be niceties.

## Risks and open questions

- **`useRef` mutation in render body and the compiler.** The compiler treats refs as mutable and does not memoize through them, but it may still flag the pattern in dev warnings. If the in-render mutation interferes with observation, fall back to incrementing inside a `useEffect(() => { renders.current += 1; })` and displaying it on the next render — accepting that we see the value with one-render lag.
- **JSX identity short-circuit.** Even without `React.memo`, the compiler's intra-component cache returns the same JSX reference when props are unchanged. React may bail out of subtree reconciliation when an element reference is identical to the previous render. If so, the compiler-only column may also avoid re-rendering existing items on "Add item" — directly contradicting the claim. This is exactly what the example should reveal.
- **Compiler plugin availability.** `babel-plugin-react-compiler` must be installed from npm at a version compatible with React 19. Implementation should verify the install before wiring it into `vite.config.ts`.
- **`"use no memo"` scope.** The directive is documented as both file-level and function-level. We rely on the file-level form. If the installed version of the compiler accepts only the function-level form, place the directive at the top of `BaselineItem`'s function body instead.

## Success criteria

- `npm run dev` serves the page; all three columns render.
- Both buttons work and update the visible render counts.
- Build output contains compiler-generated cache code for `MemoDemo.tsx` (verified by grep).
- Build output for `BaselineItem.tsx` is **not** compiler-transformed (verified by grep — no `useMemoCache` in that module's compiled chunk, or directive preserved).
- The user can articulate, after using the demo, what the compiler contributes, what `memo` adds on top, and whether the PR author's claim holds in this minimal setting.
