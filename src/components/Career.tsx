"use client";

import { createContext, useContext, useState } from "react";
import CareerStrip, { jobIn, useThisMonth } from "@/components/CareerStrip";
import ShippingClock from "@/components/ShippingClock";
import { profile } from "@/data/portfolio";
import { FIRST, activeIn, jobs, monthName } from "@/lib/career";
import { cn } from "@/lib/utils";

// The header's clock and month strip, and the experience list that follows along with it.

const CareerContext = createContext<{ month: number | null; setMonth: (month: number | null) => void }>({
  month: null,
  setMonth: () => {},
});

export function CareerProvider({ children }: { children: React.ReactNode }) {
  const [month, setMonth] = useState<number | null>(null);
  return <CareerContext.Provider value={{ month, setMonth }}>{children}</CareerContext.Provider>;
}

export function CareerHeader({ renderedAt }: { renderedAt: number }) {
  const { month, setMonth } = useContext(CareerContext);
  const last = useThisMonth(renderedAt);
  const job = jobIn(month);

  return (
    <header className="mb-14 flex flex-col items-start sm:mb-16 lg:mb-[clamp(1.625rem,3.8vh,3rem)]">
      <h1 className="text-base font-medium leading-snug tracking-[-0.015em] text-foreground dark:text-stone-100">{profile.name}</h1>
      <p className="mt-1 w-full truncate text-sm leading-snug text-muted-foreground dark:text-stone-400">
        {month === null ? (
          profile.role
        ) : (
          <>
            {job && <span className="text-foreground dark:text-stone-200">{job.title}, </span>}
            {monthName(month)}
          </>
        )}
      </p>
      <ShippingClock renderedAt={renderedAt} className="mt-5 flex items-baseline gap-2.5 text-[11.5px] text-muted-foreground dark:text-stone-500 [&_[data-digits]]:text-[26px] [&_[data-digits]]:font-medium [&_[data-digits]]:tracking-[-0.03em] [&_[data-digits]]:text-foreground dark:[&_[data-digits]]:text-stone-100" />

      <CareerStrip last={last} month={month} setMonth={setMonth} className="mt-1.5 w-full max-w-sm" />
      <div aria-hidden="true" className="mt-1.5 flex w-full max-w-sm justify-between text-[10px] leading-none text-muted-foreground dark:text-stone-500">
        <span>{Math.floor(FIRST / 12)}</span>
        <span>Now</span>
      </div>
    </header>
  );
}

export function ExperienceList() {
  const { month } = useContext(CareerContext);

  return (
    <ol className="divide-y divide-border/60 dark:divide-stone-800/70">
      {jobs.map((job) => (
        <li
          key={`${job.title}-${job.date}`}
          className={cn(
            "grid gap-y-1.5 py-[clamp(0.5rem,1.15vh,0.9rem)] transition-opacity duration-150 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-x-6 sm:gap-y-0",
            month !== null && !activeIn(job, month) && "opacity-35",
          )}
        >
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[13.5px] leading-snug text-foreground dark:text-stone-200">{job.title}</span>
              {job.end === Infinity && (
                <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
              )}
            </div>
            {job.company && (
              <p className="mt-1.5 truncate text-[11.5px] leading-snug text-muted-foreground dark:text-stone-500">{job.company}</p>
            )}
          </div>
          <span className="shrink-0 text-[11.5px] leading-snug text-muted-foreground dark:text-stone-500 sm:whitespace-nowrap sm:text-right">
            {job.date}
          </span>
        </li>
      ))}
    </ol>
  );
}
