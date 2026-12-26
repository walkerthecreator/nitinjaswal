"use client";

import { Fragment, useEffect, useRef } from "react";
import { yearsShipping } from "@/lib/career";
import styles from "./ShippingClock.module.css";

// Eight decimals of a year, so the last wheel passes about three digits a second.
const DECIMALS = 8;

// How far each wheel has turned, first digit first. The last one never stops; every other wheel
// moves on while the one after it goes from 9 to 0.
function turns(years: number) {
  const scaled = years * 10 ** DECIMALS;
  const count = Math.floor(years).toString().length + DECIMALS;
  const wheels: number[] = [];
  for (let i = 0; i < count; i++) {
    const digit = Math.floor(scaled / 10 ** i) % 10;
    wheels.push(digit + (i ? Math.max(0, wheels[i - 1] - 9) : scaled % 1));
  }
  return wheels.reverse();
}

// Each wheel is eleven rows tall: 0 to 9, then 0 again.
const turnTo = (turn: number) => `translateY(${((turn / 11) * -100).toFixed(3)}%)`;

// `renderedAt` comes from the server, so the first client render matches a page built earlier.
export default function ShippingClock({ renderedAt, ...props }: { renderedAt: number } & React.ComponentProps<"p">) {
  const root = useRef<HTMLSpanElement>(null);
  const start = turns(yearsShipping(renderedAt)).map(Math.floor);

  useEffect(() => {
    const wheels = [...root.current!.querySelectorAll<HTMLElement>("[data-wheel]")];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const roll = () => {
      turns(yearsShipping(Date.now())).forEach((turn, i) => {
        if (wheels[i]) wheels[i].style.transform = turnTo(calm ? Math.floor(turn) : turn);
      });
      if (!calm) frame = requestAnimationFrame(roll);
    };
    roll();
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <p {...props}>
      <span className="sr-only">{yearsShipping(renderedAt).toFixed(1)} years shipping</span>
      <span ref={root} aria-hidden="true" data-digits="" className={styles.wheels}>
        {start.map((digit, i) => {
          const decimal = i - (start.length - DECIMALS);
          return (
            <Fragment key={start.length - i}>
              {decimal === 0 && <span>.</span>}
              {/* The faster a wheel turns, the quieter it is. */}
              <span className={styles.wheel} style={{ opacity: decimal < 2 ? 1 : 1 - (decimal - 1) * 0.1 }}>
                <span data-wheel="" style={{ transform: turnTo(digit) }} />
              </span>
            </Fragment>
          );
        })}
      </span>
      <span aria-hidden="true">years shipping</span>
    </p>
  );
}
