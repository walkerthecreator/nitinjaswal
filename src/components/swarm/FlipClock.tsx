"use client";

import { useEffect, useRef, useState } from "react";
import { yearsShipping } from "@/lib/career";
import styles from "./FlipClock.module.css";

// The eighth decimal of a year changes three times a second, so the board only catches up once a
// second: often enough to look live, with a rest between flips.
const DECIMALS = 8;
const BEAT = 1000;
const FLIP = 420;
// While the board settles, every flap runs through a few digits, and they stop from left to right.
const RATTLE = 80;
const FIRST_STOP = 4;

const digitsAt = (now: number) => Math.floor(yearsShipping(now) * 10 ** DECIMALS).toString();

function Flap({ digit, flip }: { digit: string; flip: number }) {
  // A turn keeps the speed it started with, even if the board has slowed down since.
  const [shown, setShown] = useState({ digit, before: digit, turn: 0, flip });
  if (digit !== shown.digit) setShown({ digit, before: shown.digit, turn: shown.turn + 1, flip });
  const { before, turn } = shown;

  return (
    <span className={styles.flap} style={{ "--flip": `${shown.flip}ms` } as React.CSSProperties}>
      <span className={styles.top}>{shown.digit}</span>
      <span className={styles.bottom}>{before}</span>
      {turn > 0 && (
        <>
          <span key={`fall-${turn}`} className={`${styles.top} ${styles.fall}`}>{before}</span>
          <span key={`land-${turn}`} className={`${styles.bottom} ${styles.land}`}>{shown.digit}</span>
        </>
      )}
    </span>
  );
}

// `renderedAt` comes from the server, so the first client render matches a page built earlier.
export default function FlipClock({ renderedAt, ...props }: { renderedAt: number } & React.ComponentProps<"p">) {
  const root = useRef<HTMLParagraphElement>(null);
  const [digits, setDigits] = useState(() => digitsAt(renderedAt));
  const [flip, setFlip] = useState(FLIP);

  useEffect(() => {
    const el = root.current!;
    let timer = 0;
    const keepTime = () => {
      setFlip(FLIP);
      setDigits(digitsAt(Date.now()));
      timer = window.setTimeout(keepTime, BEAT);
    };
    const rattle = (step: number) => {
      const target = digitsAt(Date.now());
      if (step >= FIRST_STOP + target.length) return keepTime();
      setFlip(RATTLE);
      setDigits([...target].map((digit, i) => (Number(digit) + 10 - (Math.max(0, FIRST_STOP + i - step) % 10)) % 10).join(""));
      timer = window.setTimeout(rattle, RATTLE, step + 1);
    };

    // The board rattles into place when an agent puts it down.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const placed = new MutationObserver(() => {
      if (calm || el.dataset.on === undefined) return;
      clearTimeout(timer);
      rattle(0);
    });
    placed.observe(el, { attributeFilter: ["data-on"] });
    keepTime();
    return () => {
      placed.disconnect();
      clearTimeout(timer);
    };
  }, []);

  const point = digits.length - DECIMALS;
  return (
    <p ref={root} {...props}>
      <span className="sr-only">{yearsShipping(renderedAt).toFixed(1)} years shipping</span>
      <span aria-hidden="true" data-digits="" className={styles.board}>
        {[...digits].flatMap((digit, i) => [
          i === point && <span key="point" className={styles.point}>.</span>,
          <Flap key={digits.length - i} digit={digit} flip={flip} />,
        ])}
      </span>
      <span aria-hidden="true">years shipping</span>
    </p>
  );
}
