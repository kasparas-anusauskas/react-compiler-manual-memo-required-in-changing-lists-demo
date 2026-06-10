# React Compiler vs. Manual `memo` on Lists Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a side-by-side React 19 playground that illustrates when manual `React.memo` still helps even with the React Compiler enabled, specifically on list rendering.

**Architecture:** Single-page demo. `MemoDemo` holds `count` and `items` state and inlines three `.map()` panels — **baseline** (file opts out via `"use no memo";` directive, no `memo`), **compiler** (compiler runs, no `memo`), and **compiler + memo**. No `ItemList` wrapper — the three panels are written out verbatim so the UI maps 1:1 to the code. Each item displays its own render counter via `useRef`. Styling is minimal: a single `display: flex` for layout, native elements otherwise.

**Tech Stack:** React 19, React Compiler (`babel-plugin-react-compiler`), Vite, TypeScript.

**Spec:** [`docs/superpowers/specs/2026-06-10-react-compiler-list-memo-design.md`](../specs/2026-06-10-react-compiler-list-memo-design.md)

**Note on testing:** This is a visual playground; the spec deliberately scoped out automated tests. The "test" for each task is either a build/lint check or a manual browser verification step. Each task still ends with a commit.

---

## Task 1: Enable the React Compiler

**Files:**
- Modify: `package.json` (via `npm install`)
- Modify: `vite.config.ts`

- [ ] **Step 1: Install the React Compiler Babel plugin**

Run:
```bash
npm install --save-dev babel-plugin-react-compiler
```

Expected: install completes without errors, `package.json` `devDependencies` now contains `babel-plugin-react-compiler`. If npm reports the package is missing or renamed, run `npm view babel-plugin-react-compiler version` and adjust before continuing. Do not proceed if the package fails to install — investigate first.

- [ ] **Step 2: Wire the plugin into Vite's React plugin**

Replace the entire contents of `vite.config.ts` with:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: ['babel-plugin-react-compiler'],
      },
    }),
  ],
  server: {
    port: 4173,
  },
});
```

- [ ] **Step 3: Verify the build runs and the compiler emits cache code**

Run:
```bash
npm run build
```

Expected: build completes without errors. Then run:
```bash
grep -r "useMemoCache\|c\[0\]\s*=\|react/compiler-runtime" dist/ | head -5
```

Expected: at least one match. If there are zero matches, the compiler did not run — recheck the babel config before moving on.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json vite.config.ts
git commit -m "Enable React Compiler via babel-plugin-react-compiler"
```

---

## Task 2: Create `BaselineItem` (with compiler escape hatch)

**Files:**
- Create: `src/BaselineItem.tsx`

- [ ] **Step 1: Create `src/BaselineItem.tsx`**

The `"use no memo";` directive must be the very first statement in the file:

```tsx
"use no memo";

import { useRef } from 'react';

export type Item = { id: string; label: string };

export function BaselineItem({ item }: { item: Item }) {
  const renders = useRef(0);
  renders.current += 1;

  return (
    <li>
      {item.label} — renders: {renders.current}
    </li>
  );
}
```

`Item` is exported from this file so `MemoDemo.tsx` can import the type from one place.

- [ ] **Step 2: Type-check**

Run:
```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Build and verify the directive took effect**

Run:
```bash
npm run build
```

Expected: build succeeds. Then locate the chunk containing `BaselineItem` and inspect it:

```bash
grep -l "BaselineItem" dist/assets/*.js
```

Expected: at least one file. For each matching file, check the function body:

```bash
grep -A 8 "function BaselineItem" dist/assets/*.js | head -30
```

Expected: the function body should reference `useRef` directly with no `useMemoCache(`, `_c[`, or `react/compiler-runtime` call surrounding it. If compiler cache code appears inside `BaselineItem`, the directive did not take effect — try moving `"use no memo";` to be the first statement inside the function body (function-level form) instead of at file level, then rebuild.

- [ ] **Step 4: Commit**

```bash
git add src/BaselineItem.tsx
git commit -m "Add BaselineItem with 'use no memo' directive"
```

---

## Task 3: Create `CompilerItem` and `MemoItem`

**Files:**
- Create: `src/MemoDemo.tsx`

- [ ] **Step 1: Create `src/MemoDemo.tsx`**

```tsx
import { memo, useRef } from 'react';

import type { Item } from './BaselineItem';

export function CompilerItem({ item }: { item: Item }) {
  const renders = useRef(0);
  renders.current += 1;

  return (
    <li>
      {item.label} — renders: {renders.current}
    </li>
  );
}

export const MemoItem = memo(CompilerItem);
```

The body of `CompilerItem` is intentionally byte-for-byte identical to `BaselineItem` — the only thing changing across the three columns is which mechanism (compiler, `memo`, both, neither) is applied. No `displayName`, no helpers.

- [ ] **Step 2: Type-check**

Run:
```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/MemoDemo.tsx
git commit -m "Add CompilerItem and MemoItem"
```

---

## Task 4: Build the `MemoDemo` parent with three inline panels

**Files:**
- Modify: `src/MemoDemo.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Update imports in `src/MemoDemo.tsx`**

At the top of `src/MemoDemo.tsx`, change:

```tsx
import { memo, useRef } from 'react';

import type { Item } from './BaselineItem';
```

to:

```tsx
import { memo, useRef, useState } from 'react';

import { BaselineItem, type Item } from './BaselineItem';
```

- [ ] **Step 2: Append the `MemoDemo` parent component**

Append to the end of `src/MemoDemo.tsx`:

```tsx
const INITIAL_ITEMS: Item[] = [
  { id: 'a', label: 'Item A' },
  { id: 'b', label: 'Item B' },
  { id: 'c', label: 'Item C' },
  { id: 'd', label: 'Item D' },
  { id: 'e', label: 'Item E' },
];

export default function MemoDemo() {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<Item[]>(INITIAL_ITEMS);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        label: 'Item ' + String.fromCharCode(65 + prev.length),
      },
    ]);
  };

  return (
    <main>
      <h1>React Compiler vs. manual <code>memo</code> on lists</h1>
      <p>
        Click <b>Increment counter</b> to re-render the parent without
        changing <code>items</code>. Click <b>Add item</b> to push a new item
        (existing items keep their object identity). Watch which items&apos;
        render counts tick up in each column.
      </p>
      <button onClick={() => setCount((c) => c + 1)}>
        Increment counter (count: {count})
      </button>
      <button onClick={addItem}>Add item ({items.length} total)</button>

      <div style={{ display: 'flex', gap: 24, marginTop: 16 }}>
        <section>
          <h2>Baseline ("use no memo")</h2>
          <ul>
            {items.map((item) => (
              <BaselineItem key={item.id} item={item} />
            ))}
          </ul>
        </section>

        <section>
          <h2>Compiler only</h2>
          <ul>
            {items.map((item) => (
              <CompilerItem key={item.id} item={item} />
            ))}
          </ul>
        </section>

        <section>
          <h2>Compiler + memo</h2>
          <ul>
            {items.map((item) => (
              <MemoItem key={item.id} item={item} />
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
```

The three `.map()` panels are written out verbatim. Each panel maps directly to one column on screen — reading the file top-to-bottom should match scanning the UI left-to-right.

- [ ] **Step 3: Replace `src/App.tsx`**

Replace the entire contents of `src/App.tsx` with:

```tsx
import MemoDemo from './MemoDemo';

function App() {
  return <MemoDemo />;
}

export default App;
```

- [ ] **Step 4: Type-check**

Run:
```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/MemoDemo.tsx src/App.tsx
git commit -m "Add MemoDemo parent with three inline comparison panels"
```

---

## Task 5: Final verification in the browser

This task does not write code. It runs the demo and confirms the behavior matches (or contradicts) the hypothesis in the spec.

**Files:**
- Modify: `docs/superpowers/specs/2026-06-10-react-compiler-list-memo-design.md` (append findings only)

- [ ] **Step 1: Type-check and build once more**

Run:
```bash
npx tsc --noEmit && npm run build
```

Expected: both succeed.

- [ ] **Step 2: Start the dev server**

Run in a separate terminal (keep it running through step 7):
```bash
npm run dev
```

Expected: Vite prints a local URL (`http://localhost:4173/` per `vite.config.ts`).

- [ ] **Step 3: Open the URL and confirm the demo loads**

Open the URL printed in step 2. Confirm:
- Three sections sit side by side: `Baseline ("use no memo")`, `Compiler only`, `Compiler + memo`.
- Each section has five list items (A–E) and each item shows `renders: 1`.

- [ ] **Step 4: Verify the "Increment counter" behavior**

Click "Increment counter" three times. Record the per-section render counts.

Predicted outcome (per the spec):
- Baseline: every item reads `renders: 4` (no memoization at all).
- Compiler only: every item stays at `renders: 1` (compiler memoizes the unchanged `.map()`).
- Compiler + memo: every item stays at `renders: 1`.

If any section differs from the prediction, note the actual result for step 6.

- [ ] **Step 5: Verify the "Add item" behavior**

Reload the page (to reset counters), then click "Add item" once. Record the per-section render counts.

Predicted outcome (per the spec):
- Baseline: every existing item reads `renders: 2`; new item `renders: 1`.
- Compiler only: open question — likely every existing item reads `renders: 2`, matching baseline, but the compiler's intra-component cache might short-circuit via JSX identity. Record what you actually see.
- Compiler + memo: every existing item stays at `renders: 1`; new item `renders: 1`. This is the PR's predicted behavior.

The interesting comparison is "Compiler only" vs. the other two. If "Compiler only" matches "Baseline", the PR author's claim is supported. If it matches "Compiler + memo", the claim is weakened.

- [ ] **Step 6: Record findings in the spec**

Open `docs/superpowers/specs/2026-06-10-react-compiler-list-memo-design.md`. Append a new top-level section after "Expected observations (hypothesis)" titled `## Observed results`. Include a short table or three lines noting what each column did on each button click, plus a one-sentence conclusion: does the demo support, weaken, or contradict the PR author's claim?

Then commit:
```bash
git add docs/superpowers/specs/2026-06-10-react-compiler-list-memo-design.md
git commit -m "Record observed behavior from the memo demo"
```

- [ ] **Step 7: Stop the dev server**

Press `Ctrl+C` in the terminal running `npm run dev`.
