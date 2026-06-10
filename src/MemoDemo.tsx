import { memo, useRef, useState } from "react";

import { BaselineItem, type Item } from "./BaselineItem";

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

const INITIAL_ITEMS: Item[] = [
  { id: "a", label: "Item A" },
  { id: "b", label: "Item B" },
  { id: "c", label: "Item C" },
  { id: "d", label: "Item D" },
  { id: "e", label: "Item E" },
];

export default function MemoDemo() {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<Item[]>(INITIAL_ITEMS);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        label: "Item " + String.fromCharCode(65 + prev.length),
      },
    ]);
  };

  return (
    <main>
      <h1>
        React Compiler vs. manual <code>memo</code> on lists
      </h1>
      <p>
        Click <b>Increment counter</b> to re-render the parent without changing{" "}
        <code>items</code>. Click <b>Add item</b> to push a new item (existing
        items keep their object identity). Watch which items&apos; render counts
        tick up in each column.
      </p>
      <hr />
      <p>
        Notes: I was surprised even "baseline" with react compiler disabled does
        not rerender on state changes of parent. Turns out this is because the
        parent itself is compiler-optimized. And so it's output is "memoized" -
        the list of items.
      </p>

      <p>
        But you'll see how compiler only and compiler + memo behave differnetly
        when the list itself is changed (a new item is added).
      </p>
      <button onClick={() => setCount((c) => c + 1)}>
        Increment counter (count: {count})
      </button>
      <button onClick={addItem}>Add item ({items.length} total)</button>

      <div style={{ display: "flex", gap: 24, marginTop: 16 }}>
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
