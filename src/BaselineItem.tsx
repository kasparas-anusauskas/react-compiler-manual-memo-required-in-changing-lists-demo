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
