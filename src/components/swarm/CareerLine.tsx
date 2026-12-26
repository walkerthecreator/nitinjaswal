"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import CareerStrip, { jobIn, useThisMonth } from "@/components/CareerStrip";
import { FIRST, monthName } from "@/lib/career";

// Pixels from one bar to the next.
const PITCH = 7;

// How far the label may hang past the text column, so its pointer clears the rounded corner.
const HANG = 9;
const PADDING = 10;

// When the text changes, the old one leaves upwards and the new one follows it in from below.
function Roll({ text }: { text: string }) {
  const [shown, setShown] = useState({ text, before: "", turn: 0 });
  if (text !== shown.text) setShown({ text, before: shown.text, turn: shown.turn + 1 });

  return (
    <span className="swarm-roll">
      <span key={shown.turn} data-roll={shown.turn ? "in" : undefined}>{shown.text}</span>
      {shown.turn > 0 && <span key={`out-${shown.turn}`} data-roll="out">{shown.before}</span>}
    </span>
  );
}

// Says what the month was spent on, or that it is still to come. It points down at that month's bar,
// and stays inside the column near the ends while the pointer keeps to the bar.
function Label({ month, soon }: { month: number; soon: boolean }) {
  const label = useRef<HTMLParagraphElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const job = jobIn(month);
  // Rolled separately, so moving to the next month leaves the job and the year alone.
  const [name, year] = monthName(month).split(" ");
  const parts = soon ? ["Coming soon", "", ""] : [job ? `${job.title}, ` : "", `${name.slice(0, 3)} `, year];

  useLayoutEffect(() => {
    const el = label.current!;
    const tip = pointer.current!;
    const bar = el.parentElement!.querySelector<HTMLElement>("[role=slider]")!.children[month - FIRST] as HTMLElement;
    const column = el.closest("header")!.clientWidth;
    const width = text.current!.offsetWidth + PADDING * 2;
    const x = bar.offsetLeft + bar.offsetWidth / 2;
    const left = Math.max(-HANG, Math.min(column + HANG - width, x - width / 2));

    // It opens in place, and only slides from there.
    const opening = !el.style.width;
    if (opening) el.style.transition = tip.style.transition = "none";
    el.style.width = `${width}px`;
    el.style.transform = `translateX(${left}px)`;
    tip.style.transform = `translateX(${x - left}px)`;
    if (opening) {
      el.getBoundingClientRect();
      el.style.transition = tip.style.transition = "";
    }
  }, [month, soon]);

  return (
    <p ref={label} aria-hidden="true" className="swarm-career-label" style={{ paddingInline: PADDING }}>
      <span className="swarm-career-text">
        <span ref={text}>
          {parts.map((part, i) => (
            <Roll key={i} text={part} />
          ))}
        </span>
      </span>
      <span ref={pointer} className="swarm-career-tip" />
    </p>
  );
}

// The career strip as it sits in the swarm header. Months still to come fill the rest of the column,
// if there is any left.
export default function CareerLine({ renderedAt }: { renderedAt: number }) {
  const root = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState<number | null>(null);
  const [room, setRoom] = useState(91);
  const last = useThisMonth(renderedAt);

  useEffect(() => {
    const resizes = new ResizeObserver(([entry]) => setRoom(Math.floor(entry.contentRect.width / PITCH)));
    resizes.observe(root.current!);
    return () => resizes.disconnect();
  }, []);

  const shipped = last - FIRST + 1;
  const upcoming = Math.max(0, room - shipped);

  return (
    <div ref={root} data-part="extra" className="swarm-career">
      <div>
        <CareerStrip last={last} upcoming={upcoming} month={month} setMonth={setMonth} tickClassName="w-0.5" />
        {month !== null && <Label month={month} soon={month > last} />}
      </div>
      <p aria-hidden="true" className="swarm-career-ends">
        <span>{Math.floor(FIRST / 12)}</span>
        <span
          style={{
            left: `${((shipped - 1) / (shipped + upcoming - 1)) * 100}%`,
            transform: `translateX(${upcoming ? -50 : -100}%)`,
          }}
        >
          Now
        </span>
      </p>
    </div>
  );
}
