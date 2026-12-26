"use client";

import { useEffect, useState } from "react";
import { FIRST, activeIn, jobs, monthName, monthOf } from "@/lib/career";
import { cn } from "@/lib/utils";

// Jobs are listed newest first, so where two overlap this is the later one.
export const jobIn = (month: number | null) =>
  month === null ? undefined : jobs.find((candidate) => activeIn(candidate, month));

// The current month: from the server first, so it matches a page built in an earlier one.
export function useThisMonth(renderedAt: number) {
  const [month, setMonth] = useState(() => monthOf(renderedAt));
  useEffect(() => setMonth(monthOf(Date.now())), []);
  return month;
}

type Props = {
  last: number; // this month
  upcoming?: number; // how many months to show after it
  month: number | null; // the one being looked at, if any
  setMonth: (month: number | null) => void;
  className?: string;
  tickClassName?: string;
  rest?: number; // how tall a bar stands when nothing is near it, as a share of its full height
};

// One tick for every month since the first job. Drag, hover or use the arrow keys to go back in time.
export default function CareerStrip({ last, upcoming = 0, month, setMonth, className, tickClassName, rest = 0.45 }: Props) {
  const end = last + upcoming;
  const months = Array.from({ length: end - FIRST + 1 }, (_, i) => FIRST + i);
  const soon = month !== null && month > last;
  const job = soon ? undefined : jobIn(month);

  const scrub = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const along = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setMonth(FIRST + Math.round(along * (months.length - 1)));
  };

  const step = (event: React.KeyboardEvent) => {
    const from = month ?? last;
    const to = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: FIRST, End: end }[event.key];
    if (event.key === "Escape") setMonth(null);
    if (to === undefined) return;
    event.preventDefault();
    setMonth(Math.min(end, Math.max(FIRST, to)));
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Career by month"
      aria-valuemin={FIRST}
      aria-valuemax={end}
      aria-valuenow={month ?? last}
      aria-valuetext={month === null ? "Now" : soon ? "Coming soon" : [job?.title, monthName(month)].filter(Boolean).join(", ")}
      onPointerDown={scrub}
      onPointerMove={scrub}
      onPointerLeave={() => setMonth(null)}
      onPointerCancel={() => setMonth(null)}
      onKeyDown={step}
      onBlur={() => setMonth(null)}
      className={cn(
        "flex h-8 cursor-pointer touch-pan-y select-none items-end justify-between rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background dark:focus-visible:ring-offset-stone-950",
        className,
      )}
    >
      {months.map((tick) => {
        const distance = month === null ? Infinity : Math.abs(tick - month);
        const worked = tick <= last && jobs.some((candidate) => activeIn(candidate, tick));
        // The current job has no end, but its bars stop at this month.
        const lit = job ? tick <= last && activeIn(job, tick) : tick === month;
        const least = tick === last ? rest + 0.31 : rest;

        return (
          <span key={tick} className="flex h-full items-end">
            <span
              style={{ transform: `scaleY(${Math.max(least, [1, 0.76, 0.6][distance] ?? 0)})` }}
              className={cn(
                "h-6 w-px origin-bottom bg-foreground transition duration-150 ease-out motion-reduce:transition-none dark:bg-stone-100",
                lit ? "opacity-90" : worked ? "opacity-30" : "opacity-10",
                tick === last && "bg-emerald-500 opacity-100 dark:bg-emerald-500",
                tickClassName,
              )}
            />
          </span>
        );
      })}
    </div>
  );
}
