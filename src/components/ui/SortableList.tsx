'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

/** What a row gets so it can show a drag handle. Rows without a handle simply cannot be dragged. */
export type SortableHandle = { node: ReactNode; dragging: boolean };

type Drag = { id: string; from: number; to: number; dy: number; settling: boolean };
type Box = { top: number; height: number };

/**
 * A list that can be reordered by dragging a handle (mouse, finger or pen) or with the keyboard:
 * focus the handle, then Alt + Arrow Up / Down. The dragged card lifts, the others glide out of the way,
 * and it settles into its new place. The list only reports the move; the owner decides what to do with it.
 */
export function SortableList<T>({ items, getId, onMove, renderItem, disabled = false, label = 'question', className = 'flex flex-col gap-3' }: {
  items: T[]; getId: (item: T) => string; onMove: (from: number, to: number) => void;
  renderItem: (item: T, index: number, handle: SortableHandle) => ReactNode;
  disabled?: boolean; label?: string; className?: string;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [note, setNote] = useState('');
  const refs = useRef(new Map<string, HTMLDivElement>());
  const boxes = useRef<Box[]>([]);
  const gap = useRef(12);
  const start = useRef({ y: 0, scroll: 0 });
  const pointerY = useRef(0);
  const focusAfter = useRef<string | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  // After a keyboard move, keep the keyboard on the same card's handle.
  useLayoutEffect(() => {
    if (!focusAfter.current) return;
    refs.current.get(focusAfter.current)?.querySelector<HTMLElement>('[data-sort-handle]')?.focus();
    focusAfter.current = null;
  });

  const measure = () => {
    boxes.current = items.map((it) => {
      const r = refs.current.get(getId(it))!.getBoundingClientRect();
      return { top: r.top + window.scrollY, height: r.height };
    });
    gap.current = boxes.current.length > 1 ? Math.max(0, boxes.current[1].top - (boxes.current[0].top + boxes.current[0].height)) : 12;
  };

  const update = useCallback(() => {
    setDrag((d) => {
      if (!d || d.settling) return d;
      const dy = pointerY.current - start.current.y + (window.scrollY - start.current.scroll);
      const b = boxes.current[d.from];
      const centre = b.top + b.height / 2 + dy;
      let to = d.from;
      boxes.current.forEach((x, i) => {
        const mid = x.top + x.height / 2;
        if (i < d.from && centre < mid) to = Math.min(to, i);
        if (i > d.from && centre > mid) to = Math.max(to, i);
      });
      return { ...d, dy, to };
    });
  }, []);

  // While dragging near the top or bottom edge of the screen, scroll the page.
  const dragging = drag !== null && !drag.settling;
  useEffect(() => {
    if (!dragging) return;
    const id = window.setInterval(() => {
      const y = pointerY.current;
      const edge = 90;
      if (y < edge) window.scrollBy(0, -Math.ceil((edge - y) / 6));
      else if (y > window.innerHeight - edge) window.scrollBy(0, Math.ceil((y - (window.innerHeight - edge)) / 6));
      update();
    }, 16);
    return () => window.clearInterval(id);
  }, [dragging, update]);

  function down(e: PointerEvent<HTMLElement>, index: number) {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    measure();
    pointerY.current = e.clientY;
    // The card follows the finger even if the page scrolls while dragging: dy = finger move + scroll since the start.
    start.current = { y: e.clientY, scroll: window.scrollY };
    setDrag({ id: getId(items[index]), from: index, to: index, dy: 0, settling: false });
  }
  function moveP(e: PointerEvent<HTMLElement>) {
    if (!drag || drag.settling) return;
    pointerY.current = e.clientY;
    update();
  }
  function up() {
    if (!drag || drag.settling) return;
    const { from, to } = drag;
    // Glide the card into the slot it is about to take, then apply the move.
    const b = boxes.current;
    let finalDy = 0;
    if (to > from) for (let i = from + 1; i <= to; i++) finalDy += b[i].height + gap.current;
    else for (let i = to; i < from; i++) finalDy -= b[i].height + gap.current;
    setDrag({ ...drag, dy: finalDy, settling: true });
    window.setTimeout(() => {
      setDrag(null);
      if (to !== from) { onMoveRef.current(from, to); setNote(`Moved ${label} ${from + 1} to position ${to + 1} of ${items.length}.`); }
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
  }
  function cancel() { setDrag(null); }

  function key(e: KeyboardEvent<HTMLElement>, index: number) {
    if (disabled || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const to = index + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= items.length) return;
    focusAfter.current = getId(items[index]);
    onMove(index, to);
    setNote(`Moved ${label} ${index + 1} to position ${to + 1} of ${items.length}.`);
  }

  return (
    <>
      <div className={className}>
        {items.map((item, i) => {
          const id = getId(item);
          const isDragged = drag?.id === id;
          let shift = 0;
          if (drag && !isDragged) {
            const h = boxes.current[drag.from].height + gap.current;
            if (drag.from < drag.to && i > drag.from && i <= drag.to) shift = -h;
            if (drag.from > drag.to && i >= drag.to && i < drag.from) shift = h;
          }
          const style = isDragged
            ? { transform: `translateY(${drag!.dy}px) scale(1.015)`, transition: drag!.settling ? 'transform 180ms ease, box-shadow 180ms ease' : 'none', zIndex: 30, position: 'relative' as const }
            : { transform: shift ? `translateY(${shift}px)` : undefined, transition: drag ? 'transform 200ms ease' : undefined };
          const handle: SortableHandle = {
            dragging: isDragged,
            node: disabled ? null : (
              <button type="button" data-sort-handle aria-label={`Move ${label} ${i + 1}. Drag, or press Alt and the up or down arrow.`}
                      onPointerDown={(e) => down(e, i)} onPointerMove={moveP} onPointerUp={up} onPointerCancel={cancel} onKeyDown={(e) => key(e, i)}
                      style={{ touchAction: 'none' }}
                      className={`flex size-9 flex-none items-center justify-center rounded-lg border border-dashed border-[#9c9ab8] text-muted hover:bg-cream ${isDragged ? 'cursor-grabbing' : 'cursor-grab'}`}>⠿</button>
            ),
          };
          return (
            <div key={id} ref={(el) => { if (el) refs.current.set(id, el); else refs.current.delete(id); }} style={style}
                 className={`motion-reduce:!transition-none ${isDragged ? 'rounded-2xl shadow-[0_18px_40px_-12px_rgba(30,27,75,0.35)]' : ''}`}>
              {renderItem(item, i, handle)}
            </div>
          );
        })}
      </div>
      <p role="status" aria-live="polite" className="sr-only">{note}</p>
    </>
  );
}
