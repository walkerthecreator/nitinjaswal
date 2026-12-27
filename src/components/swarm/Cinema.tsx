"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Image from "next/image";

export type Film = {
  title: string;
  by: string;
  /** A 2:3 file in public/images/movies. */
  poster: string;
  /** The colour the screen throws on the seats. */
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

const TURN = 5000;

// One film at a time on the screen. It moves on by itself until someone picks a film.
export default function Cinema({ films }: { films: Film[] }) {
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    if (held || picked || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setAt((at + 1) % films.length), TURN);
    return () => clearTimeout(timer);
  }, [at, held, picked, films.length]);

  return (
    <div className="swarm-cinema" style={{ "--swarm-glow": films[at].glow } as CSSProperties}>
      <div
        className="swarm-screen"
        onPointerEnter={(event) => event.pointerType === "mouse" && setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        <div className="swarm-haze" aria-hidden="true">
          {films.map(({ poster }, i) => (
            <Image key={poster} src={`/images/movies/${poster}`} alt="" width={90} height={135} sizes="45px" data-on={i === at || undefined} />
          ))}
        </div>
        <div className="swarm-poster" aria-hidden="true">
          {films.map(({ poster }, i) => (
            <Image
              key={poster}
              src={`/images/movies/${poster}`}
              alt=""
              width={454}
              height={681}
              sizes="(max-width: 560px) 44vw, 227px"
              quality={90}
              loading={i === 0 ? "eager" : "lazy"}
              data-on={i === at || undefined}
            />
          ))}
        </div>
        <div className="swarm-film" aria-live={picked ? "polite" : "off"}>
          <h3>{films[at].title}</h3>
          <p>{films[at].by}</p>
        </div>
        <ul className="swarm-picks">
          {films.map(({ title, poster }, i) => (
            <li key={poster}>
              <button
                type="button"
                aria-label={title}
                aria-pressed={i === at}
                onClick={() => {
                  setAt(i);
                  setPicked(true);
                }}
              >
                <Image src={`/images/movies/${poster}`} alt="" width={90} height={135} sizes="45px" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="swarm-light" aria-hidden="true" />
      <div className="swarm-row" data-row="back" style={seats} aria-hidden="true" />
      <div className="swarm-viewer" style={person} aria-hidden="true" />
      <div className="swarm-row" style={seats} aria-hidden="true" />
    </div>
  );
}
