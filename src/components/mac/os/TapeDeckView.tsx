"use client";

import { useEffect, useRef, useState } from "react";
import { createTapeDeck, trackLength, TRACKS, type TapeDeck } from "./tape";

// The Tape Deck: a small desk accessory in the style of the period. A one-bit cassette whose
// reels turn while it plays (and whose tape winds from one reel to the other), a counter,
// and a row of piano-key transport buttons.

const time = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// A reel: hub with spokes, and the pack of tape wound on it (`amount` 0..1).
function Reel({ amount, spinning }: { amount: number; spinning: boolean }) {
  const pack = 7 + amount * 9;
  return (
    <svg viewBox="-17 -17 34 34" className="mac-reel" aria-hidden="true">
      <circle r={pack} className="mac-reel-pack" />
      <g className={spinning ? "mac-reel-hub is-spinning" : "mac-reel-hub"}>
        <circle r="6.5" className="mac-reel-ring" />
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <rect key={angle} x="-0.75" y="-6.5" width="1.5" height="3" transform={`rotate(${angle})`} />
        ))}
        <circle r="2" className="mac-reel-ring" />
      </g>
    </svg>
  );
}

export default function TapeDeckView() {
  const deck = useRef<TapeDeck | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const track = TRACKS[index];
  const length = trackLength(track);

  const engine = () => (deck.current ??= createTapeDeck());

  // Closing the window stops the tape.
  useEffect(() => () => deck.current?.dispose(), []);

  // Run the counter, and move on to the next song at the end of this one.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const at = engine().position();
      if (at >= length) {
        const next = (index + 1) % TRACKS.length;
        setIndex(next);
        setPosition(0);
        engine().play(TRACKS[next]);
      } else setPosition(at);
    }, 200);
    return () => window.clearInterval(timer);
  }, [playing, index, length]);

  const press = (action: () => void) => {
    engine().click();
    action();
  };

  const toggle = () =>
    press(() => {
      if (playing) {
        engine().pause();
        setPosition(engine().position());
        setPlaying(false);
      } else {
        engine().play(track, position);
        setPlaying(true);
      }
    });

  const stop = () =>
    press(() => {
      engine().stop();
      setPosition(0);
      setPlaying(false);
    });

  const skip = (by: -1 | 1) =>
    press(() => {
      // Back to the start of this song first, as a deck rewinds, unless already there.
      const next = by < 0 && position > 3 ? index : (index + by + TRACKS.length) % TRACKS.length;
      setIndex(next);
      setPosition(0);
      if (playing) engine().play(TRACKS[next]);
      else engine().stop();
    });

  const progress = Math.min(1, position / length);

  return (
    <div className="mac-deck">
      <div className="mac-cassette">
        <div className="mac-cassette-label">
          <span className="mac-cassette-side">A</span>
          <span className="mac-cassette-title">{track.title}</span>
        </div>
        <div className="mac-cassette-window">
          <Reel amount={1 - progress} spinning={playing} />
          <span className="mac-cassette-tape" aria-hidden="true" />
          <Reel amount={progress} spinning={playing} />
        </div>
        <span className="mac-cassette-screw is-left" aria-hidden="true" />
        <span className="mac-cassette-screw is-right" aria-hidden="true" />
      </div>

      <div className="mac-deck-display" aria-live="polite">
        <span>
          {index + 1}/{TRACKS.length}
        </span>
        <span className="mac-deck-title">{playing ? `▶ ${track.title}` : track.title}</span>
        <span>{time(position)}</span>
      </div>

      <div className="mac-deck-controls">
        <button type="button" className="mac-key" aria-label="Previous song" onClick={() => skip(-1)}>
          <svg viewBox="0 0 11 9" aria-hidden="true">
            <path d="M1 1h1.5v7H1zM10 1v7L6 4.5zM6.5 1v7L2.5 4.5z" />
          </svg>
        </button>
        <button type="button" className={`mac-key${playing ? " is-down" : ""}`} aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
          <svg viewBox="0 0 11 9" aria-hidden="true">
            {playing ? <path d="M3 1h2v7H3zM6.5 1h2v7h-2z" /> : <path d="M3 1v7l6-3.5z" />}
          </svg>
        </button>
        <button type="button" className="mac-key" aria-label="Stop" onClick={stop}>
          <svg viewBox="0 0 11 9" aria-hidden="true">
            <path d="M3 1.5h6v6H3z" />
          </svg>
        </button>
        <button type="button" className="mac-key" aria-label="Next song" onClick={() => skip(1)}>
          <svg viewBox="0 0 11 9" aria-hidden="true">
            <path d="M1 1v7l4-3.5zM4.5 1v7l4-3.5zM8.5 1H10v7H8.5z" />
          </svg>
        </button>
        <label className="mac-deck-volume">
          <span>Vol</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(event) => {
              const value = Number(event.target.value);
              setVolume(value);
              engine().setVolume(value);
            }}
            aria-label="Volume"
          />
        </label>
      </div>
    </div>
  );
}
