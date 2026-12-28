"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";

export type Film = {
  title: string;
  by: string;
  /** A 2:3 file in public/images/movies. */
  poster: string;
  /** The colour it throws on the seats. */
  glow: string;
};

const seat = [
  "   #######   ",
  "  #########  ",
  "  #########  ",
  "  #########  ",
  "  #########  ",
  "  #########  ",
  "  #########  ",
  " ## ##### ## ",
  " ## ##### ## ",
  " ########### ",
  "  #########  ",
];
const viewer = ["  ###  ", " ##### ", " ##### ", " ##### ", " ##### ", "  ###  "];

// Pixel art as a CSS mask, so one element can repeat it across any window and take its colours from the page.
const mask = (art: string[]) => {
  const dots = art.flatMap((row, y) => [...row].map((dot, x) => (dot === "#" ? `M${x} ${y}h.8v.8h-.8z` : ""))).join("");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${art[0].length} ${art.length}'><path d='${dots}'/></svg>`;
  return { "--art": `url("data:image/svg+xml,${encodeURIComponent(svg)}")` } as CSSProperties;
};
const seats = mask(seat);
const person = mask(viewer);

const SMALL = "(max-width: 560px) 64px, 80px"; // a poster in the grid
const TURN = 3000;
const GAP = 10; // between a poster and its card
const EDGE = 8; // of the window
const BAR = 60; // the nav along the bottom of it

// Every film on one screen. The light moves along them by itself, and pointing at one, tapping it or
// tabbing to it brings up its card.
export default function Cinema({ films }: { films: Film[] }) {
  const [lit, setLit] = useState(0);
  const [open, setOpen] = useState(false);
  const cinema = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  const show = (i: number) => {
    setLit(i);
    setOpen(true);
  };

  useEffect(() => {
    if (open) {
      const close = (event: Event) => {
        if (event instanceof KeyboardEvent ? event.key === "Escape" : !grid.current!.contains(event.target as Node)) setOpen(false);
      };
      document.addEventListener("pointerdown", close);
      document.addEventListener("keydown", close);
      return () => {
        document.removeEventListener("pointerdown", close);
        document.removeEventListener("keydown", close);
      };
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setLit((now) => (now + 1) % films.length), TURN);
    return () => clearInterval(timer);
  }, [open, films.length]);

  // Above the poster if there is room, or on the side that has more of it.
  useLayoutEffect(() => {
    const opening = !wasOpen.current;
    wasOpen.current = open;
    if (!open) return;
    const el = card.current!;
    const frame = cinema.current!.getBoundingClientRect();
    const spot = grid.current!.children[lit].getBoundingClientRect();
    const middle = spot.left + spot.width / 2;
    const left = Math.max(EDGE, Math.min(document.documentElement.clientWidth - EDGE - el.offsetWidth, middle - el.offsetWidth / 2));
    const height = el.offsetHeight + GAP;
    const floor = window.innerHeight - BAR;
    const fits = spot.top - height >= EDGE;
    const above = fits || spot.top - EDGE > floor - spot.bottom;
    const top = above ? EDGE : Math.min(floor - el.offsetHeight, spot.bottom + GAP);

    // It opens in place, and only slides from there.
    if (opening) el.style.transitionProperty = "opacity, scale";
    // Above, it is held by its foot, so a longer title makes it grow upwards.
    el.style.translate = `${left - frame.left}px ${fits ? `calc(${spot.top - GAP - frame.top}px - 100%)` : `${top - frame.top}px`}`;
    el.style.transformOrigin = `${middle - left}px ${above ? "100%" : "0"}`;
    if (opening) {
      el.getBoundingClientRect();
      el.style.transitionProperty = "";
    }
  }, [open, lit]);

  const { title, by, poster, glow } = films[lit];

  return (
    <div ref={cinema} className="swarm-cinema" style={{ "--swarm-glow": glow } as CSSProperties}>
      <ul ref={grid} className="swarm-screen" onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}>
        {films.map((film, i) => (
          <li key={film.poster}>
            <button
              type="button"
              aria-label={`${film.title}, ${film.by}`}
              data-lit={i === lit || undefined}
              onPointerEnter={(event) => event.pointerType === "mouse" && show(i)}
              onFocus={(event) => event.currentTarget.matches(":focus-visible") && show(i)}
              onBlur={() => setOpen(false)}
              onClick={(event) => {
                const again = open && i === lit && (event.nativeEvent as PointerEvent).pointerType === "touch";
                if (again) setOpen(false);
                else show(i);
              }}
            >
              <Image src={`/images/movies/${film.poster}`} alt="" width={128} height={192} sizes={SMALL} />
            </button>
          </li>
        ))}
      </ul>

      {/* The small poster is already here, so it stands in until the sharp one arrives. */}
      <div ref={card} className="swarm-card" data-open={open || undefined} aria-hidden="true">
        <div>
          <Image key={poster} src={`/images/movies/${poster}`} alt="" width={128} height={192} sizes={SMALL} />
          {open && <Image key={`${poster} sharp`} src={`/images/movies/${poster}`} alt="" width={304} height={456} sizes="152px" quality={90} />}
        </div>
        <p>{title}</p>
        <p>{by}</p>
      </div>

      <div className="swarm-light" aria-hidden="true" />
      <div className="swarm-viewer" style={person} aria-hidden="true" />
      <div className="swarm-row" style={seats} aria-hidden="true" />
    </div>
  );
}
