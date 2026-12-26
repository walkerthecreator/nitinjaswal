"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Day } from "@/lib/github";
import Popup from "./Popup";
import { shipFor, slices } from "./ships";
import { squares } from "./squares";

const plural = (count: number) =>
  `${count ? count.toLocaleString("en") : "No"} contribution${count === 1 ? "" : "s"}`;
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString("en", { timeZone: "UTC", ...options });
// Square root, so one very busy day doesn't leave all the others in the dark.
const shade = (count: number, most: number) => (count ? 0.62 + 0.38 * Math.sqrt(count / most) : 0.34);

type ShipProps = { art: string[]; days: Day[]; first: number; most: number; hot: number | null };

// `first` is where the month starts in the year, and `hot` the day of the year being pointed at.
const Ship = memo(function Ship({ art, days, first, most, hot }: ShipProps) {
  const cut = useMemo(() => slices(art, days.length), [art, days.length]);
  const width = art[0].length;
  return (
    <svg
      viewBox={`0 0 ${width} ${art.length}`}
      style={{ width: `calc(${width} * var(--px))`, height: `calc(${art.length} * var(--px))` }}
      aria-hidden="true"
    >
      {cut.map(({ solid, light, area }, i) => {
        const lit = first + i === hot;
        return (
          <g
            key={days[i].date}
            data-day={first + i}
            data-lit={lit || undefined}
            opacity={lit ? 1 : shade(days[i].count, most) * (hot === null ? 1 : 0.6)}
          >
            <path d={area} fill="transparent" />
            <path d={solid} />
            <path d={light} opacity={0.75} />
          </g>
        );
      })}
    </svg>
  );
});

const VIEWS = { line: "Line", single: "Single", grid: "Grid", number: "Number" };
type View = keyof typeof VIEWS;

// A year of contributions, drawn from its days and brighter where there was more: as the ship each
// month earned, laid out three ways, or as the year's total.
export default function Contributions({ days }: { days: Day[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const [view, setView] = useState<View>("line");
  const [seen, setSeen] = useState(false);
  const [day, setDay] = useState<number | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  const total = days.reduce((sum, { count }) => sum + count, 0);
  const most = Math.max(1, ...days.map(({ count }) => count));
  const number = useMemo(() => squares(String(total), days.length), [total, days.length]);

  const months = useMemo(() => {
    const groups = new Map<string, { first: number; days: Day[] }>();
    days.forEach((entry, i) => {
      const id = entry.date.slice(0, 7);
      if (!groups.has(id)) groups.set(id, { first: i, days: [] });
      groups.get(id)!.days.push(entry);
    });
    // The calendar opens with the last few days of a thirteenth month.
    return [...groups].slice(-12).map(([id, group]) => {
      const count = group.days.reduce((sum, entry) => sum + entry.count, 0);
      return { id, count, ship: shipFor(count), ...group };
    });
  }, [days]);

  // The single ship starts on the busiest month.
  const [chosen, setChosen] = useState(() => months.reduce((a, b) => (b.count > a.count ? b : a)).id);

  // The line opens on the latest month, with the rest of the year trailing off behind it.
  const toLatest = useCallback((row: HTMLElement | null) => {
    if (row) row.scrollLeft = row.scrollWidth;
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  const point = (event: React.PointerEvent) => {
    const target = event.target as Element;
    const found = target.closest("[data-day]")?.getAttribute("data-day");
    const over = target.closest("[data-month]")?.getAttribute("data-month") ?? null;
    // Between a ship's windows and masts, hold on to the day it was last on.
    if (!found && day !== null && target.closest(".swarm-fleet svg") && days[day].date.startsWith(over!)) return;
    pointer.current = { x: event.clientX, y: event.clientY };
    setDay(found ? Number(found) : null);
    setMonth(over);
    if (over) setChosen(over);
  };
  const clear = () => {
    setDay(null);
    setMonth(null);
  };

  const picked = day === null ? undefined : days[day];
  const active = picked?.date.slice(0, 7) ?? month;
  const shown = months.find(({ id }) => id === chosen)!;

  const sail = ({ id, count, ship, first, days: its }: (typeof months)[number]) => {
    const here = picked && id === active;
    return (
      <>
        <div>
          <Ship key={id} art={ship.art} days={its} first={first} most={most} hot={here ? day : null} />
        </div>
        <p>
          {format(id, { month: "short" })} <span>{count}</span>
        </p>
        {/* Kept when empty, so nothing moves as days come and go. */}
        <p>
          {here && (
            <>
              <span className="swarm-hit">{picked.count}</span> on {format(picked.date, { month: "short", day: "numeric" })}
            </>
          )}
        </p>
      </>
    );
  };

  return (
    <>
      <div className="swarm-head" data-part="block">
        <h2 id="contributions">Contributions</h2>
        <div className="swarm-switch" role="group" aria-label="Show contributions as">
          {(Object.keys(VIEWS) as View[]).map((id) => (
            <button
              key={id}
              aria-pressed={view === id}
              onClick={() => {
                clear();
                setView(id);
              }}
            >
              {VIEWS[id]}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={ref}
        className="swarm-year"
        data-part="block"
        data-seen={seen || undefined}
        onPointerDown={point}
        onPointerMove={point}
        // A finger lifting also counts as leaving, and what it picked should stay up to be read.
        onPointerLeave={(event) => event.pointerType === "mouse" && clear()}
      >
        {view === "number" && (
          <>
            <svg
              className="swarm-number"
              viewBox={`0 0 ${number.width} ${number.height}`}
              role="img"
              aria-label={`${plural(total)} in the last year`}
            >
              {number.blocks.map((block) => {
                const { count, date } = days[block.day];
                const lit = block.day === (day ?? days.length - 1);
                const near = active === null || date.startsWith(active);
                return (
                  <g
                    key={`${block.x} ${block.y}`}
                    data-day={block.day}
                    data-lit={lit || undefined}
                    opacity={lit ? 1 : shade(count, most) * (near ? 1 : 0.5)}
                    style={{ "--at": block.day / days.length } as CSSProperties}
                  >
                    {/* Covers the gaps too, so the pointer never falls between two squares. */}
                    <rect x={block.x} y={block.y} width={1} height={1} fill="transparent" />
                    <rect x={block.x} y={block.y} width={0.88} height={0.88} />
                  </g>
                );
              })}
            </svg>
            <p aria-hidden="true">
              {picked ? (
                <>
                  <span className="swarm-hit">{picked.count}</span> on{" "}
                  {format(picked.date, { month: "short", day: "numeric", year: "numeric" })}
                </>
              ) : (
                "in the last year"
              )}
            </p>
          </>
        )}

        {view === "single" && (
          <>
            <div className="swarm-fleet" data-view="single">
              <div data-month={shown.id}>{sail(shown)}</div>
            </div>
            <ul className="swarm-docks" aria-label="What each month shipped">
              {months.map(({ id, count, ship }) => (
                <li key={id} data-month={id}>
                  <button
                    aria-pressed={id === chosen}
                    aria-label={`${format(id, { month: "long" })}, ${plural(count)}, ${ship.name}`}
                    onFocus={() => setChosen(id)}
                    onClick={() => setChosen(id)}
                  >
                    <svg width={ship.art[0].length} height={ship.art.length} aria-hidden="true">
                      <path d={slices(ship.art, 1)[0].area} />
                    </svg>
                    {format(id, { month: "short" })}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {(view === "line" || view === "grid") && (
          <ul
            key={view}
            ref={toLatest}
            className="swarm-fleet"
            data-view={view}
            aria-label="What each month shipped"
            tabIndex={view === "line" ? 0 : undefined}
            onPointerDown={(event) => {
              if (view !== "line" || event.pointerType !== "mouse") return;
              drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!drag.current) return;
              event.currentTarget.scrollLeft = drag.current.left + drag.current.x - event.clientX;
            }}
            onLostPointerCapture={() => (drag.current = null)}
          >
            {months.map((entry, i) => (
              <li
                key={entry.id}
                data-month={entry.id}
                data-lit={(!picked && entry.id === active) || undefined}
                style={{ "--at": i } as CSSProperties}
              >
                {sail(entry)}
              </li>
            ))}
          </ul>
        )}

        {picked && <Popup count={picked.count} at={pointer} />}
      </div>
    </>
  );
}
