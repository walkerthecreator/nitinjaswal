"use client";

import { useEffect, useState } from "react";
import { beep, output } from "./system";

// Desk accessories: the small tools that lived in the system menu. The Alarm Clock was one
// of the originals; the Calendar is drawn the same way.

export type Alarm = { hour: number; minute: number; on: boolean };

export const DEFAULT_ALARM: Alarm = { hour: 7, minute: 30, on: false };

export function alarmTime({ hour, minute }: Alarm) {
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

// ---------------------------------------------------------------- The alarm's sound

// Browsers only allow sound after the visitor has done something, so the audio is opened
// when the alarm is set, ready for when it rings.
export function primeAlarm() {
  output();
}

// The system beep, three times over.
export function ringAlarm() {
  for (let round = 0; round < 3; round++) window.setTimeout(() => beep(2), round * 900);
}

// ---------------------------------------------------------------- Alarm Clock

function useNow(interval: number) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), interval);
    return () => window.clearInterval(timer);
  }, [interval]);
  return now;
}

function BellIcon() {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" className="mac-clock-bell">
      <path d="M8 1.5c-3 0-4.5 2.5-4.5 5v3l-1.5 2.5h12l-1.5-2.5v-3c0-2.5-1.5-5-4.5-5zM6.5 13.5a1.5 1.5 0 0 0 3 0" />
    </svg>
  );
}

// A number box with the little up and down arrows beside it, as the system's settings had.
function Stepper({ label, value, display, onStep }: { label: string; value: number; display: string; onStep: (by: 1 | -1) => void }) {
  return (
    <span
      className="mac-stepper"
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuetext={display}
      onKeyDown={(event) => {
        if (event.key === "ArrowUp") onStep(1);
        else if (event.key === "ArrowDown") onStep(-1);
        else return;
        event.preventDefault();
      }}
    >
      <span className="mac-stepper-value">{display}</span>
      <span className="mac-stepper-arrows">
        <button type="button" tabIndex={-1} aria-label={`${label} up`} onClick={() => onStep(1)}>
          <svg viewBox="0 0 7 4" aria-hidden="true">
            <path d="M0 4 3.5 0 7 4z" />
          </svg>
        </button>
        <button type="button" tabIndex={-1} aria-label={`${label} down`} onClick={() => onStep(-1)}>
          <svg viewBox="0 0 7 4" aria-hidden="true">
            <path d="M0 0h7L3.5 4z" />
          </svg>
        </button>
      </span>
    </span>
  );
}

export function AlarmClockView({ alarm, onAlarm }: { alarm: Alarm; onAlarm: (alarm: Alarm) => void }) {
  const now = useNow(1000);
  const set = (next: Partial<Alarm>) => {
    primeAlarm();
    onAlarm({ ...alarm, ...next });
  };

  return (
    <div className="mac-clock">
      <div className="mac-clock-face" aria-live="off">
        <span className="mac-clock-time">
          {now ? now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" }) : " "}
        </span>
        <span className="mac-clock-date">
          {now ? now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : " "}
        </span>
      </div>
      <div className="mac-clock-alarm">
        <BellIcon />
        <Stepper
          label="Alarm hour"
          value={alarm.hour}
          display={String(alarm.hour % 12 || 12)}
          onStep={(by) => set({ hour: (alarm.hour + by + 24) % 24 })}
        />
        <span className="mac-clock-colon">:</span>
        <Stepper
          label="Alarm minute"
          value={alarm.minute}
          display={String(alarm.minute).padStart(2, "0")}
          onStep={(by) => set({ minute: (alarm.minute + by * 5 + 60) % 60 })}
        />
        <button type="button" className="mac-clock-ampm" aria-label="Switch AM or PM" onClick={() => set({ hour: (alarm.hour + 12) % 24 })}>
          {alarm.hour < 12 ? "AM" : "PM"}
        </button>
        <label className="mac-check">
          <input type="checkbox" checked={alarm.on} onChange={(event) => set({ on: event.target.checked })} />
          <span className="mac-check-box" aria-hidden="true" />
          On
        </label>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Calendar

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function CalendarView() {
  const now = useNow(60000);
  const [month, setMonth] = useState<Date | null>(null);
  const [picked, setPicked] = useState<Date | null>(null);

  useEffect(() => {
    if (!now) return;
    setMonth((current) => current ?? new Date(now.getFullYear(), now.getMonth(), 1));
    setPicked((current) => current ?? now);
  }, [now]);

  if (!now || !month || !picked) return <div className="mac-cal" />;

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  // Always six weeks, so the window keeps its size from month to month.
  const days = Array.from({ length: 42 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay() + i));
  const step = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const today = () => {
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setPicked(now);
  };

  return (
    <div className="mac-cal">
      <div className="mac-cal-head">
        <button type="button" className="mac-cal-arrow" aria-label="Previous month" onClick={() => step(-1)}>
          <svg viewBox="0 0 5 9" aria-hidden="true">
            <path d="M5 0v9L0 4.5z" />
          </svg>
        </button>
        <button type="button" className="mac-cal-title" title="Go to today" onClick={today}>
          {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </button>
        <button type="button" className="mac-cal-arrow" aria-label="Next month" onClick={() => step(1)}>
          <svg viewBox="0 0 5 9" aria-hidden="true">
            <path d="M0 0v9l5-4.5z" />
          </svg>
        </button>
      </div>
      <div className="mac-cal-grid" role="grid" aria-label={month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}>
        {WEEKDAYS.map((day, i) => (
          <span key={i} className="mac-cal-weekday" role="columnheader">
            {day}
          </span>
        ))}
        {days.map((day) => {
          const classes = [
            "mac-cal-day",
            day.getMonth() !== month.getMonth() && "is-outside",
            sameDay(day, now) && "is-today",
            sameDay(day, picked) && "is-picked",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={day.toISOString()}
              type="button"
              role="gridcell"
              className={classes}
              aria-label={day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              aria-selected={sameDay(day, picked)}
              onClick={() => {
                setPicked(day);
                if (day.getMonth() !== month.getMonth()) setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
              }}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
      <div className="mac-cal-foot">
        {sameDay(picked, now) ? "Today, " : ""}
        {picked.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
      </div>
    </div>
  );
}
