"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import CareerStrip, { jobIn, useThisMonth } from "@/components/CareerStrip";
import { FIRST, monthName } from "@/lib/career";
import Roll from "./Roll";

// Pixels from one bar to the next.
const PITCH = 7;

// How far the label may hang past the bars: the card's padding and border, so it ends at its edge.
const HANG = 11;
const PADDING = 10;

// Says what the month was spent on, or that it is still to come. It points down at that month's bar,
// and stays inside the card near the ends while the pointer keeps to the bar.
function Label({ month, soon }: { month: number; soon: boolean }) {
  const label = useRef<HTMLParagraphElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const job = jobIn(month);
  // Rolled separately, so moving to the next month leaves the job alone.
  const [name, year] = monthName(month).split(" ");
  const what = soon ? "Coming soon" : job ? `${job.title}, ` : "";
  const when = soon ? "" : name.slice(0, 3);

  useLayoutEffect(() => {
    const el = label.current!;
    const tip = pointer.current!;
    const bar = el.parentElement!.querySelector<HTMLElement>("[role=slider]")!.children[month - FIRST] as HTMLElement;
    const column = el.parentElement!.clientWidth;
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
    <p ref={label} aria-hidden="true" className="swarm-label" style={{ paddingInline: PADDING }}>
      <span className="swarm-label-text">
        <span ref={text}>
          <Roll text={what} />
          <Roll text={when} />
          {/* Only where there is no room for the year beside the card. */}
          <span className="swarm-label-year">
            <Roll text={soon ? "" : ` ${year}`} />
          </span>
        </span>
      </span>
      <span ref={pointer} className="swarm-label-tip" />
    </p>
  );
}

// The career strip as it sits in the swarm header. Months still to come fill the rest of the card,
// if there is any left.
export default function CareerLine({ renderedAt }: { renderedAt: number }) {
  const root = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState<number | null>(null);
  const [room, setRoom] = useState(88);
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
        <CareerStrip
          last={last}
          upcoming={upcoming}
          month={month}
          setMonth={setMonth}
          rest={0.6}
          className="h-6 items-center [&>span]:items-center"
          tickClassName="w-0.5 origin-center"
        />
        {month !== null && (
          <>
            <Label month={month} soon={month > last} />
            <p aria-hidden="true" className="swarm-career-year">
              <Roll text={String(Math.floor(month / 12))} />
            </p>
          </>
        )}
      </div>
    </div>
  );
}
