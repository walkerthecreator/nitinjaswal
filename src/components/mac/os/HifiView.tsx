"use client";

import { useEffect, useRef } from "react";
import { pause, play, prepare, seek, setVolume, skip, stop, useHifi } from "./hifi";
import { click } from "./system";

// The Hi-Fi: the computer's music player, laid out like a nineties mini system but drawn in the
// desktop's own one bit, ink on paper. A faceplate with screws and a power lamp; a reverse-video
// display with seven-segment track and time, a scrolling title, status lamps and a spectrum
// analyser; a seek groove; transport keys, a speaker grille and a volume knob; and the playlist
// as a list window. It drives the same player as the speaker on the desk.

const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");
const clockTime = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${pad(Math.max(0, seconds) % 60)}`;

// Which segments light for each digit: a to f clockwise from the top, g across the middle.
const DIGITS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abdeg",
  "3": "abcdg",
  "4": "bcfg",
  "5": "acdfg",
  "6": "acdefg",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
};

// A seven-segment readout built from blocks of screen pixels. Unlit segments show faintly, as
// they do through the glass of a real display.
function Segments({ text }: { text: string }) {
  return (
    <span className="mac-hifi-segments" aria-hidden="true">
      {[...text].map((char, i) =>
        char === ":" ? (
          <span key={i} className="mac-hifi-colon">
            <i />
            <i />
          </span>
        ) : (
          <span key={i} className="mac-hifi-digit">
            {[..."abcdefg"].map((segment) => (
              <i key={segment} className={`is-${segment}${DIGITS[char]?.includes(segment) ? " is-lit" : ""}`} />
            ))}
          </span>
        ),
      )}
    </span>
  );
}

// The spectrum analyser. The previews stream from another site, which keeps their samples out
// of the page's reach, so the bars are a lively imitation that follows play and pause rather
// than a measurement. Drawn straight to the DOM so it doesn't re-render the player.
function Spectrum({ on }: { on: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const bars = [...root.querySelectorAll<HTMLElement>("[data-bar]")];
    const peaks = [...root.querySelectorAll<HTMLElement>("[data-peak]")];
    const level = bars.map(() => 0);
    const peak = bars.map(() => 0);
    // Levels are drawn in whole blocks, as an LCD would.
    const steps = 9;
    let raf = 0;
    let last = performance.now();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.55)), 6);
      bars.forEach((bar, i) => {
        const f = i / bars.length;
        // Lows are louder and slower, highs flicker; a kick lifts the lows on the beat.
        const want = on
          ? Math.min(1, (0.9 - f * 0.45) * (0.55 + 0.45 * Math.sin(t * (1.3 + f * 7) + i * 1.7) * Math.sin(t * (0.6 + f * 3.1) + i)) + beat * (0.5 - f * 0.45) + Math.random() * 0.08 * f)
          : 0;
        level[i] += (Math.max(0, want) - level[i]) * (want > level[i] ? 0.45 : 0.12);
        peak[i] = Math.max(level[i], peak[i] - dt * 0.35);
        const blocks = Math.round(level[i] * steps);
        const top = Math.round(peak[i] * steps);
        bar.style.height = `${(blocks / steps) * 100}%`;
        peaks[i].style.bottom = `${(Math.max(0, top - 1) / steps) * 100}%`;
        peaks[i].style.opacity = top > blocks ? "1" : "0";
      });
      if (on || peak.some((p) => p > 0.02)) raf = requestAnimationFrame(frame);
    };
    if (!still) raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return (
    <div ref={ref} className="mac-hifi-spectrum" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="mac-hifi-band">
          <i data-bar />
          <b data-peak />
        </span>
      ))}
    </div>
  );
}

// The volume knob: drag up or down, scroll, or use the arrow keys.
function Knob({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const drag = useRef<{ y: number; start: number } | null>(null);
  const set = (next: number) => onChange(Math.max(0, Math.min(1, Math.round(next * 20) / 20)));
  return (
    <div className="mac-hifi-knob-wrap">
      {Array.from({ length: 11 }, (_, i) => (
        <span key={i} className={`mac-hifi-tick${i / 10 <= value + 0.001 ? " is-lit" : ""}`} style={{ transform: `rotate(${-135 + i * 27}deg)` }} />
      ))}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        className="mac-hifi-knob"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { y: event.clientY, start: value };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          set(drag.current.start + (drag.current.y - event.clientY) / (box.height * 2.5));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={(event) => set(value - Math.sign(event.deltaY) * 0.05)}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowRight") set(value + 0.05);
          if (event.key === "ArrowDown" || event.key === "ArrowLeft") set(value - 0.05);
        }}
      >
        <span className="mac-hifi-knob-cap" style={{ transform: `rotate(${-135 + value * 270}deg)` }}>
          <i />
        </span>
      </div>
    </div>
  );
}

function Key({ label, icon, down, onClick, disabled }: { label: string; icon: React.ReactNode; down?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="mac-hifi-keycell">
      <button
        type="button"
        className={`mac-hifi-key${down ? " is-down" : ""}`}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          click(0.8);
          onClick();
        }}
      >
        <svg viewBox="0 0 13 7" shapeRendering="crispEdges" aria-hidden="true">
          {icon}
        </svg>
      </button>
      <span className="mac-hifi-legend" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}

export default function HifiView() {
  const hifi = useHifi();
  // Fetch the playlist as soon as the player opens, so it can be listed before anything plays.
  useEffect(() => prepare(), []);
  const song = hifi.songs[hifi.index];
  const ready = hifi.library === "ready";
  const started = hifi.position > 0;
  const progress = hifi.duration ? Math.min(1, hifi.position / hifi.duration) : 0;
  const listRef = useRef<HTMLOListElement>(null);

  // Keep the current song in view in the playlist.
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(".is-current")?.scrollIntoView({ block: "nearest" });
  }, [hifi.index]);

  const title =
    hifi.library === "error"
      ? "NO DISC"
      : hifi.library === "loading"
        ? "READING DISC…"
        : song
          ? `${song.artist} — ${song.title}`.toUpperCase()
          : "HI-FI";
  const detail = hifi.library === "error" ? "The records couldn’t load" : song ? [song.album, song.year].filter(Boolean).join(" · ") : "";

  return (
    <div className="mac-hifi">
      <div className="mac-hifi-face">
        <span className="mac-hifi-screw is-left" aria-hidden="true" />
        <span className="mac-hifi-screw is-right" aria-hidden="true" />

        <div className="mac-hifi-top">
          <span className="mac-hifi-silk">STEREO COMPONENT SYSTEM</span>
          <span className="mac-hifi-power">
            <i className={hifi.playing ? "is-on" : undefined} />
            POWER
          </span>
        </div>

        {/* The display, in reverse video. */}
        <div className="mac-hifi-lcd">
          <div className="mac-hifi-lcd-row">
            <div className="mac-hifi-readout">
              <span className="mac-hifi-cap">TRACK</span>
              <Segments text={ready ? pad(hifi.index + 1) : "--"} />
            </div>
            <div className="mac-hifi-title" aria-live="polite">
              <div className="mac-hifi-marquee">
                <div className={`mac-hifi-marquee-track${hifi.playing ? " is-moving" : ""}`}>
                  <span>{title}</span>
                  {hifi.playing && <span aria-hidden="true">{title}</span>}
                </div>
              </div>
              <div className="mac-hifi-detail">{detail || "\u00a0"}</div>
            </div>
            <div className="mac-hifi-readout is-time">
              <span className="mac-hifi-cap">{started ? "REMAIN" : "TIME"}</span>
              <Segments text={ready ? clockTime(started ? hifi.duration - hifi.position : hifi.duration) : "-:--"} />
            </div>
          </div>
          <div className="mac-hifi-lcd-row is-lower">
            <div className="mac-hifi-lamps" aria-hidden="true">
              <span className={hifi.playing ? "is-lit" : undefined}>PLAY</span>
              <span className={!hifi.playing && started ? "is-lit" : undefined}>PAUSE</span>
              <span className={ready ? "is-lit" : undefined}>REPEAT</span>
              <span className={hifi.playing ? "is-lit" : undefined}>STEREO</span>
            </div>
            {/* The track calendar, as on a CD player: every track on the disc, the current one lit. */}
            <div className="mac-hifi-calendar" aria-hidden="true">
              {hifi.songs.map((s, i) => (
                <span key={s.id} className={i === hifi.index ? "is-current" : undefined}>
                  {i + 1}
                </span>
              ))}
            </div>
            <Spectrum on={hifi.playing && !hifi.buffering} />
          </div>
        </div>

        {/* Seek groove. */}
        <button
          type="button"
          className="mac-hifi-seek"
          aria-label="Seek"
          disabled={!ready || !song}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            seek(((event.clientX - box.left) / box.width) * hifi.duration);
          }}
        >
          <span className="mac-hifi-seek-fill" style={{ width: `${progress * 100}%` }} />
          <span className="mac-hifi-seek-thumb" style={{ left: `${progress * 100}%` }} />
        </button>

        <div className="mac-hifi-controls">
          <div className="mac-hifi-keys">
            <Key label="PREV" disabled={!ready} onClick={() => skip(-1)} icon={<path d="M1 0h1v7H1zM7 0v7L2 3.5zM12 0v7L7 3.5z" />} />
            <Key
              label={hifi.playing ? "PAUSE" : "PLAY"}
              down={hifi.playing}
              onClick={() => (hifi.playing ? pause() : void play())}
              icon={hifi.playing ? <path d="M4 0h2v7H4zM7 0h2v7H7z" /> : <path d="M4 0v7l5-3.5z" />}
            />
            <Key label="STOP" disabled={!ready} onClick={stop} icon={<path d="M3.5 0h6v7h-6z" />} />
            <Key label="NEXT" disabled={!ready} onClick={() => skip(1)} icon={<path d="M1 0v7l5-3.5zM6 0v7l5-3.5zM11 0h1v7h-1z" />} />
          </div>
          <span className="mac-hifi-grille" aria-hidden="true" />
          <div className="mac-hifi-volume">
            <Knob value={hifi.volume} onChange={setVolume} />
            <span className="mac-hifi-legend">VOLUME</span>
          </div>
        </div>
      </div>

      {/* The playlist, as a list window. */}
      <div className="mac-hifi-list-wrap">
        <div className="mac-hifi-list-head" aria-hidden="true">
          <span>No.</span>
          <span>Title</span>
          <span>Artist</span>
        </div>
        <ol ref={listRef} className="mac-hifi-list">
          {hifi.songs.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className={i === hifi.index ? "is-current" : undefined}
                onClick={() => {
                  click(0.8);
                  void play(i);
                }}
              >
                <span className="mac-hifi-list-no">
                  {i === hifi.index && hifi.playing ? (
                    <svg viewBox="0 0 5 7" shapeRendering="crispEdges" aria-label="Playing">
                      <path d="M0 0v7l5-3.5z" />
                    </svg>
                  ) : (
                    pad(i + 1)
                  )}
                </span>
                <span className="mac-hifi-list-title">{s.title}</span>
                <span className="mac-hifi-list-artist">{s.artist}</span>
              </button>
            </li>
          ))}
          {hifi.library === "loading" && <li className="mac-hifi-list-note">Reading disc…</li>}
          {hifi.library === "error" && (
            <li className="mac-hifi-list-note">
              The records couldn&rsquo;t load.{" "}
              <button type="button" className="mac-hifi-retry" onClick={() => void play()}>
                Try again
              </button>
            </li>
          )}
        </ol>
        <div className="mac-hifi-credit">
          <span>30-second previews</span>
          {song ? (
            <a href={song.link} target="_blank" rel="noopener noreferrer">
              Full song on Apple Music
            </a>
          ) : (
            <span>from Apple Music</span>
          )}
        </div>
      </div>
    </div>
  );
}
