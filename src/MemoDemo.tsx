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
