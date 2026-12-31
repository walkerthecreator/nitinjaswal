"use client";

import { useSyncExternalStore } from "react";
import type { Song } from "@/data/music";
import { level, subscribeSettings } from "./system";

// The Hi-Fi: one record player for the whole page. The speaker on the desk and the music
// player on the computer both drive it and both show what it is doing. The songs are the
// iTunes previews that /api/music finds, played through a plain <audio> element.

export type HifiState = {
  // "idle" until something asks to play; then the playlist loads once.
  library: "idle" | "loading" | "ready" | "error";
  songs: Song[];
  index: number;
  playing: boolean;
  buffering: boolean;
  position: number; // seconds
  duration: number; // seconds; previews run about 30
  volume: number; // 0 to 1, the player's own knob; the Control Panel volume applies on top
};

let state: HifiState = { library: "idle", songs: [], index: 0, playing: false, buffering: false, position: 0, duration: 30, volume: 0.8 };
const listeners = new Set<() => void>();
let audio: HTMLAudioElement | null = null;
let loading: Promise<void> | null = null;
let failures = 0; // previews in a row that wouldn't load

function set(patch: Partial<HifiState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export function getHifi() {
  return state;
}

export function subscribeHifi(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHifi() {
  return useSyncExternalStore(subscribeHifi, getHifi, getHifi);
}

const applyVolume = () => {
  if (audio) audio.volume = Math.min(1, state.volume * level());
};

function element() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "auto";
  applyVolume();
  subscribeSettings(applyVolume);
  audio.addEventListener("timeupdate", () => set({ position: audio!.currentTime }));
  audio.addEventListener("loadedmetadata", () => set({ duration: Number.isFinite(audio!.duration) ? audio!.duration : 30 }));
  audio.addEventListener("waiting", () => set({ buffering: true }));
  audio.addEventListener("playing", () => set({ buffering: false, playing: true }));
  audio.addEventListener("pause", () => set({ playing: false }));
  audio.addEventListener("playing", () => (failures = 0));
  // At the end of a song the next one starts, round the playlist. (The element reports a
  // pause just before it ends, so this starts the next song rather than asking skip.)
  audio.addEventListener("ended", () => start((state.index + 1) % state.songs.length));
  // A preview that won't load is skipped rather than leaving the deck stuck, but only once
  // round the playlist: if none of them load, it stops.
  audio.addEventListener("error", () => {
    if (!audio?.getAttribute("src")) return;
    failures += 1;
    if (state.songs.length > 1 && failures < state.songs.length) start((state.index + 1) % state.songs.length);
    else set({ playing: false, buffering: false });
  });
  return audio;
}

function load() {
  if (state.library === "ready") return Promise.resolve();
  if (!loading) {
    set({ library: "loading" });
    loading = fetch("/api/music")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(({ songs }: { songs: Song[] }) => set({ songs, library: songs.length ? "ready" : "error" }))
      .catch(() => set({ library: "error" }))
      // A failed load can be tried again from the next press of play.
      .finally(() => {
        if (getHifi().library !== "ready") loading = null;
      });
  }
  return loading;
}

// Start loading the playlist without playing anything, so the player can list it.
export function prepare() {
  void load();
}

function start(index: number) {
  const song = state.songs[index];
  if (!song) return;
  const player = element();
  if (player.src !== song.preview) {
    player.src = song.preview;
    set({ index, position: 0, duration: 30 });
  } else if (player.ended) player.currentTime = 0;
  set({ buffering: true, playing: true });
  void player.play().catch(() => set({ playing: false, buffering: false }));
}

export async function play(index = state.index) {
  // Made from a click, so the browser lets it make a sound; the element is made now too.
  element();
  await load();
  if (state.library === "ready") start(Math.min(index, state.songs.length - 1));
}

export function pause() {
  audio?.pause();
  set({ playing: false, buffering: false });
}

export function toggle() {
  if (state.playing) pause();
  else void play();
}

export function stop() {
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
  }
  set({ playing: false, buffering: false, position: 0 });
}

export function skip(by: -1 | 1) {
  const count = state.songs.length;
  if (!count) return;
  // Back to the start of this song first, as a CD player does, unless already there.
  if (by < 0 && state.position > 3 && audio) {
    audio.currentTime = 0;
    return;
  }
  const next = (state.index + by + count) % count;
  if (state.playing) start(next);
  else {
    if (audio) audio.removeAttribute("src");
    set({ index: next, position: 0, duration: 30 });
  }
}

export function seek(seconds: number) {
  if (!audio || !audio.src) return;
  audio.currentTime = Math.max(0, Math.min(seconds, state.duration - 0.1));
  set({ position: audio.currentTime });
}

export function setVolume(volume: number) {
  set({ volume: Math.max(0, Math.min(1, volume)) });
  applyVolume();
}
