"use client";

import { useEffect, useRef, useState } from "react";
import { PATTERNS, patternUrl } from "./patterns";
import { beep, click, setSettings, typewriter, useSettings } from "./system";

// More desk accessories: Calculator, Note Pad, Key Caps and the Control Panel. The ones that
// take typing listen to the keyboard only while their window is in front.

const typingInField = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

// Light a key for a moment, as if it had been pressed.
function useFlash() {
  const [lit, setLit] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const flash = (id: string) => {
    setLit(id);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLit(null), 110);
  };
  return [lit, flash] as const;
}

// ---------------------------------------------------------------- Calculator

type CalcKey = { id: string; label: string; area?: React.CSSProperties };

const CALC_KEYS: CalcKey[] = [
  { id: "C", label: "C" },
  { id: "neg", label: "±" },
  { id: "/", label: "÷" },
  { id: "*", label: "×" },
  { id: "7", label: "7" },
  { id: "8", label: "8" },
  { id: "9", label: "9" },
  { id: "-", label: "−" },
  { id: "4", label: "4" },
  { id: "5", label: "5" },
  { id: "6", label: "6" },
  { id: "+", label: "+" },
  { id: "1", label: "1" },
  { id: "2", label: "2" },
  { id: "3", label: "3" },
  { id: "=", label: "=", area: { gridColumn: 4, gridRow: "4 / span 2" } },
  { id: "0", label: "0", area: { gridColumn: "1 / span 2" } },
  { id: ".", label: "." },
];

const OPS: Record<string, (a: number, b: number) => number> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
};

function format(n: number) {
  if (!Number.isFinite(n)) return "Error";
  const plain = String(parseFloat(n.toPrecision(10)));
  return plain.length > 12 ? n.toExponential(5) : plain;
}

export function CalculatorView({ focused }: { focused: boolean }) {
  // Kept in a ref as well as state, so presses that land in quick succession each see the
  // result of the one before.
  const calc = useRef({ display: "0", acc: null as number | null, op: null as string | null, fresh: true });
  const [display, setDisplay] = useState("0");
  const [lit, flash] = useFlash();

  const press = (id: string) => {
    flash(id);
    click(1.3);
    const c = calc.current;
    const current = parseFloat(c.display) || 0;

    if (/^[0-9]$/.test(id) || id === ".") {
      if (c.fresh || c.display === "Error") {
        c.display = id === "." ? "0." : id;
        c.fresh = false;
      } else if (c.display.replace(/[-.]/g, "").length >= 12 || (id === "." && c.display.includes("."))) {
        beep();
      } else {
        c.display = c.display === "0" && id !== "." ? id : c.display + id;
      }
    } else if (id === "C") {
      Object.assign(c, { display: "0", acc: null, op: null, fresh: true });
    } else if (id === "back") {
      if (!c.fresh && c.display !== "Error") c.display = c.display.length > 1 ? c.display.slice(0, -1) : "0";
    } else if (id === "neg") {
      if (c.display !== "0" && c.display !== "Error") c.display = c.display.startsWith("-") ? c.display.slice(1) : `-${c.display}`;
    } else if (id in OPS || id === "=") {
      let acc = current;
      if (c.op && c.acc !== null && !c.fresh) {
        acc = OPS[c.op](c.acc, current);
        if (!Number.isFinite(acc)) {
          Object.assign(c, { display: "Error", acc: null, op: null, fresh: true });
          beep();
          setDisplay(c.display);
          return;
        }
        c.display = format(acc);
      } else if (c.op && c.acc !== null && id === "=") {
        acc = c.acc;
      }
      Object.assign(c, id === "=" ? { acc: null, op: null, fresh: true } : { acc, op: id, fresh: true });
    }
    setDisplay(c.display);
  };

  // The number keys, operators, Enter, Escape and Delete work from the keyboard.
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    if (!focused) return;
    const onKey = (event: KeyboardEvent) => {
      if (typingInField(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key;
      const id =
        key === "Enter" || key === "=" ? "=" : key === "Escape" || key.toLowerCase() === "c" ? "C" : key === "Backspace" ? "back" : /^[0-9.+\-*/]$/.test(key) ? key : null;
      if (!id) return;
      event.preventDefault();
      pressRef.current(id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused]);

  return (
    <div className="mac-calc">
      <output className="mac-calc-display" aria-live="polite">
        {display}
      </output>
      <div className="mac-calc-keys">
        {CALC_KEYS.map((key) => (
          <button
            key={key.id}
            type="button"
            className={`mac-calc-key${lit === key.id ? " is-lit" : ""}`}
            style={key.area}
            aria-label={key.id === "neg" ? "Change sign" : key.id === "C" ? "Clear" : undefined}
            onClick={() => press(key.id)}
          >
            {key.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Note Pad

const PAGES = 8;
const NOTE_KEY = "mac-notepad";

export function NotePadView() {
  const [pages, setPages] = useState<string[]>(() => Array(PAGES).fill(""));
  const [page, setPage] = useState(0);

  // Each visitor's notes stay in their own browser.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(NOTE_KEY) ?? "null") as string[] | null;
      if (Array.isArray(saved)) setPages(Array.from({ length: PAGES }, (_, i) => String(saved[i] ?? "")));
    } catch {
      // Nothing saved yet.
    }
  }, []);

  const write = (text: string) => {
    const next = pages.map((p, i) => (i === page ? text : p));
    setPages(next);
    try {
      localStorage.setItem(NOTE_KEY, JSON.stringify(next));
    } catch {
      // Storage is off: the note lasts for this visit.
    }
  };

  const turn = (by: 1 | -1) => {
    click(0.8);
    setPage((page + by + PAGES) % PAGES);
  };

  return (
    <div className="mac-note">
      <textarea
        key={page}
        className="mac-note-text"
        value={pages[page]}
        maxLength={1200}
        spellCheck={false}
        aria-label={`Note Pad, page ${page + 1}`}
        placeholder={page === 0 && !pages[0] ? "Type a note. It stays in this browser." : ""}
        onChange={(event) => write(event.target.value)}
        onKeyDown={(event) => {
          // Only keys that type, plus Return and Backspace: not arrows, Shift and the like.
          if (event.metaKey || event.ctrlKey || (event.repeat && event.key !== "Backspace")) return;
          if (event.key.length === 1 || event.key === "Enter" || event.key === "Backspace") typewriter(event.key);
        }}
      />
      <div className="mac-note-foot">
        <button type="button" className="mac-note-turn" aria-label="Previous page" onClick={() => turn(-1)}>
          <svg viewBox="0 0 5 9" aria-hidden="true">
            <path d="M5 0v9L0 4.5z" />
          </svg>
        </button>
        <span className="mac-note-page">{page + 1}</span>
        <button type="button" className="mac-note-corner" aria-label="Next page" onClick={() => turn(1)}>
          <svg viewBox="0 0 14 14" aria-hidden="true">
            <path d="M0.5 13.5 13.5 0.5V13.5z" className="mac-note-under" />
            <path d="M0.5 13.5 13.5 0.5H0.5z" className="mac-note-fold" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Key Caps

type Cap = { code: string; base: string; shift?: string; label?: string; w?: number };

const letter = (c: string): Cap => ({ code: `Key${c.toUpperCase()}`, base: c, shift: c.toUpperCase() });
const KEY_ROWS: Cap[][] = [
  [
    { code: "Backquote", base: "`", shift: "~" },
    ...["1!", "2@", "3#", "4$", "5%", "6^", "7&", "8*", "9(", "0)"].map(([d, s]) => ({ code: `Digit${d}`, base: d, shift: s })),
    { code: "Minus", base: "-", shift: "_" },
    { code: "Equal", base: "=", shift: "+" },
    { code: "Backspace", base: "", label: "⌫", w: 1.6 },
  ],
  [
    { code: "Tab", base: "", label: "⇥", w: 1.5 },
    ..."qwertyuiop".split("").map(letter),
    { code: "BracketLeft", base: "[", shift: "{" },
    { code: "BracketRight", base: "]", shift: "}" },
    { code: "Backslash", base: "\\", shift: "|", w: 1.1 },
  ],
  [
    { code: "CapsLock", base: "", label: "⇪", w: 1.8 },
    ..."asdfghjkl".split("").map(letter),
    { code: "Semicolon", base: ";", shift: ":" },
    { code: "Quote", base: "'", shift: '"' },
    { code: "Enter", base: "", label: "⏎", w: 1.8 },
  ],
  [
    { code: "ShiftLeft", base: "", label: "⇧", w: 2.3 },
    ..."zxcvbnm".split("").map(letter),
    { code: "Comma", base: ",", shift: "<" },
    { code: "Period", base: ".", shift: ">" },
    { code: "Slash", base: "/", shift: "?" },
    { code: "ShiftRight", base: "", label: "⇧", w: 2.3 },
  ],
  [{ code: "Space", base: " ", label: "", w: 7 }],
];

export function KeyCapsView({ focused }: { focused: boolean }) {
  const [text, setText] = useState("");
  const [down, setDown] = useState<Set<string>>(() => new Set());
  const [shift, setShift] = useState(false);
  const [latched, setLatched] = useState(false);
  const [lit, flash] = useFlash();
  const shifted = shift || latched;

  const type = (cap: Cap, upper: boolean) => {
    click();
    if (cap.code === "Backspace") setText((t) => t.slice(0, -1));
    else if (cap.code === "Enter" || cap.code === "Tab") setText((t) => `${t} `.slice(-48));
    else if (cap.base) setText((t) => `${t}${upper && cap.shift ? cap.shift : cap.base}`.slice(-48));
  };

  // While Key Caps is in front, the real keyboard lights the keys on screen.
  const typeRef = useRef(type);
  typeRef.current = type;
  useEffect(() => {
    if (!focused) return;
    const find = (code: string) => KEY_ROWS.flat().find((cap) => cap.code === code);
    const onDown = (event: KeyboardEvent) => {
      if (typingInField(event.target) || event.metaKey || event.ctrlKey) return;
      const cap = find(event.code);
      if (!cap) return;
      if (cap.code !== "Tab") event.preventDefault();
      setDown((current) => new Set(current).add(cap.code));
      if (cap.code.startsWith("Shift")) setShift(true);
      else if (!event.repeat || cap.code === "Backspace") typeRef.current(cap, event.shiftKey);
    };
    const onUp = (event: KeyboardEvent) => {
      setDown((current) => {
        const next = new Set(current);
        next.delete(event.code);
        return next;
      });
      if (event.code.startsWith("Shift")) setShift(false);
    };
    const reset = () => {
      setDown(new Set());
      setShift(false);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", reset);
      reset();
    };
  }, [focused]);

  return (
    <div className="mac-keycaps">
      <div className="mac-keycaps-strip" aria-live="polite">
        <span>{text}</span>
        <span className="mac-caret" aria-hidden="true" />
      </div>
      <div className="mac-keycaps-board" role="group" aria-label="Keyboard">
        {KEY_ROWS.map((row, i) => (
          <div key={i} className="mac-keycaps-row">
            {row.map((cap) => {
              const isShift = cap.code.startsWith("Shift");
              const pressed = down.has(cap.code) || lit === cap.code || (isShift && latched);
              return (
                <button
                  key={cap.code}
                  type="button"
                  tabIndex={-1}
                  className={`mac-keycap${pressed ? " is-down" : ""}`}
                  style={{ flexGrow: cap.w ?? 1 }}
                  aria-label={cap.code === "Space" ? "Space" : (cap.label ?? cap.base)}
                  onClick={() => {
                    if (isShift) {
                      click();
                      setLatched(!latched);
                      return;
                    }
                    flash(cap.code);
                    type(cap, shifted);
                    if (latched) setLatched(false);
                  }}
                >
                  {cap.label ?? (shifted && cap.shift ? cap.shift : cap.base)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Control Panel

export function ControlPanelView() {
  const settings = useSettings();
  const pattern = PATTERNS[settings.pattern];

  return (
    <div className="mac-cp">
      <section className="mac-cp-row">
        <h3>Desktop Pattern</h3>
        <div className="mac-cp-patterns">
          <span className="mac-cp-preview" style={{ backgroundImage: patternUrl(pattern.rows) }} aria-hidden="true" />
          <div className="mac-cp-tiles" role="radiogroup" aria-label="Desktop pattern">
            {PATTERNS.map((p, i) => (
              <button
                key={p.name}
                type="button"
                role="radio"
                aria-checked={i === settings.pattern}
                aria-label={p.name}
                title={p.name}
                className={`mac-cp-tile${i === settings.pattern ? " is-picked" : ""}`}
                style={{ backgroundImage: patternUrl(p.rows) }}
                onClick={() => {
                  click();
                  setSettings({ pattern: i });
                }}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="mac-cp-row">
        <h3>Speaker Volume</h3>
        <div className="mac-cp-volume">
          <input
            type="range"
            className="mac-range"
            min={0}
            max={7}
            step={1}
            value={settings.volume}
            aria-label="Speaker volume"
            onChange={(event) => {
              setSettings({ volume: Number(event.target.value) });
              // As the old panel did: play the beep at the new volume.
              if (Number(event.target.value) > 0) beep();
            }}
          />
          <span className="mac-cp-ticks" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i}>{i}</span>
            ))}
          </span>
        </div>
      </section>

      <section className="mac-cp-row is-inline">
        <h3>Sounds</h3>
        <label className="mac-check">
          <input type="checkbox" checked={settings.clicks} onChange={(event) => setSettings({ clicks: event.target.checked })} />
          <span className="mac-check-box" aria-hidden="true" />
          Key and menu clicks
        </label>
      </section>

      <section className="mac-cp-row is-inline">
        <h3>Screen Saver</h3>
        <div className="mac-cp-radios" role="radiogroup" aria-label="Screen saver">
          {([1, 5, 0] as const).map((minutes) => (
            <label key={minutes} className="mac-radio">
              <input type="radio" name="mac-saver" checked={settings.saver === minutes} onChange={() => setSettings({ saver: minutes })} />
              <span className="mac-radio-dot" aria-hidden="true" />
              {minutes ? `${minutes} min` : "Never"}
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
