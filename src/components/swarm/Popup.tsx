"use client";

import { useLayoutEffect, useRef } from "react";
import Roll from "./Roll";

const PADDING = 10;
const ABOVE = 16; // the pointer
const EDGE = 8; // of the window

// A day's count on a label that follows the pointer around. `at` is where the pointer is in the
// window; it is a ref so that moving doesn't render the whole chart again.
export default function Popup({ count, at }: { count: number; at: React.MutableRefObject<{ x: number; y: number }> }) {
  const label = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = label.current!;
    const box = el.parentElement!;
    const place = () => {
      const { x, y } = at.current;
      const frame = box.getBoundingClientRect();
      const width = text.current!.offsetWidth + PADDING * 2;
      const left = Math.max(EDGE, Math.min(document.documentElement.clientWidth - EDGE - width, x - width / 2));
      el.style.width = `${width}px`;
      el.style.transform = `translate(${left - frame.left}px, calc(${y - frame.top - ABOVE}px - 100%))`;
      tip.current!.style.transform = `translateX(${x - left}px)`;
    };
    const follow = (event: PointerEvent) => {
      at.current = { x: event.clientX, y: event.clientY };
      place();
    };

    // It opens in place, and only slides from there.
    const opening = !el.style.width;
    if (opening) el.style.transition = tip.current!.style.transition = "none";
    place();
    if (opening) {
      el.getBoundingClientRect();
      el.style.transition = tip.current!.style.transition = "";
    }
    box.addEventListener("pointermove", follow);
    return () => box.removeEventListener("pointermove", follow);
  }, [count, at]);

  return (
    <div ref={label} aria-hidden="true" className="swarm-label swarm-popup" style={{ paddingInline: PADDING }}>
      <span className="swarm-label-text">
        <span ref={text}>
          <Roll text={String(count)} />
          <Roll text={count === 1 ? " contribution" : " contributions"} />
        </span>
      </span>
      <span ref={tip} className="swarm-label-tip" />
    </div>
  );
}
