"use client";

import { pause, play, skip, useHifi } from "./hifi";

// A small card over the wide shot once the speaker has been switched on: what's playing,
// with play or pause and next, and the song on Apple Music, where the preview comes from.
export default function NowPlaying() {
  const hifi = useHifi();
  if (hifi.library === "idle") return null;
  const song = hifi.songs[hifi.index];
  const busy = hifi.library === "loading" || (hifi.playing && hifi.buffering);

  return (
    <div className="mac-now" role="status" aria-live="polite">
      <span className={`mac-now-eq${hifi.playing && !hifi.buffering ? " is-on" : ""}`} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="mac-now-text">
        {hifi.library === "error" ? (
          <span className="mac-now-title">The records couldn&rsquo;t load</span>
        ) : song ? (
          <>
            <span className="mac-now-title">{song.title}</span>
            <span className="mac-now-artist">{busy ? "Cueing up…" : song.artist}</span>
          </>
        ) : (
          <span className="mac-now-title">Cueing up…</span>
        )}
      </span>
      <button type="button" className="mac-now-button" aria-label={hifi.playing ? "Pause" : "Play"} onClick={() => (hifi.playing ? pause() : void play())}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          {hifi.playing ? <path d="M3 2h2.2v8H3zM6.8 2H9v8H6.8z" /> : <path d="M3.5 1.8v8.4L10 6z" />}
        </svg>
      </button>
      <button type="button" className="mac-now-button" aria-label="Next song" disabled={!song} onClick={() => skip(1)}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 2v8l5-4zM7 2v8l1.5-1.2V3.2zM8.8 2H10v8H8.8z" />
        </svg>
      </button>
      {song && (
        <a className="mac-now-link" href={song.link} target="_blank" rel="noopener noreferrer" aria-label={`${song.title} on Apple Music`}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M4 2.5h5.5V8M9.5 2.5 2.5 9.5" />
          </svg>
        </a>
      )}
    </div>
  );
}
