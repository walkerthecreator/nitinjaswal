"use client";

import { useSyncExternalStore } from "react";
import { PATTERNS } from "./patterns";

// The system's settings, as the Control Panel sets them, and its sounds. One small store
// outside React, so the desktop, the accessories and the 3D screen all read the same values.

export type Settings = {
  pattern: number; // index into PATTERNS
  volume: number; // 0 (silent) to 7, the old speaker volume scale
  clicks: boolean; // clicks for keys and menus
  saver: 0 | 1 | 5; // minutes before the screen saver; 0 is never
};

const DEFAULTS: Settings = { pattern: 0, volume: 5, clicks: true, saver: 1 };
const KEY = "mac-settings";

let settings = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Settings> | null;
    if (saved) settings = { ...DEFAULTS, ...saved };
    if (!PATTERNS[settings.pattern]) settings.pattern = 0;
  } catch {
    // Nothing saved, or storage is off.
  }
}

export function getSettings() {
  load();
  return settings;
}

export function setSettings(patch: Partial<Settings>) {
  settings = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage is off: the change still holds for this visit.
  }
  applyVolume();
  listeners.forEach((listener) => listener());
}

export function subscribeSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSettings() {
  return useSyncExternalStore(subscribeSettings, getSettings, () => DEFAULTS);
}

// ---------------------------------------------------------------- Sound

let ctx: AudioContext | null = null;
let out: GainNode | null = null;

// The Control Panel's volume as a gain from 0 to 1, for sound that plays outside Web Audio.
export const level = () => {
  const v = getSettings().volume;
  return v <= 0 ? 0 : Math.pow(v / 7, 1.6);
};

function applyVolume() {
  if (ctx && out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.02);
}

// Everything the system plays goes through one output, at the Control Panel's volume.
// Browsers only allow sound after the visitor has done something, so this is first called
// from a click or key press.
export function output() {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = level();
    out.connect(ctx.destination);
  }
  void ctx.resume();
  return { ctx, out: out! };
}

// The system beep: a short square-wave tone, as the old speaker made.
export function beep(times = 1) {
  const { ctx, out } = output();
  const start = ctx.currentTime + 0.02;
  for (let i = 0; i < times; i++) {
    const at = start + i * 0.18;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 1046;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.12, at + 0.005);
    gain.gain.setValueAtTime(0.12, at + 0.11);
    gain.gain.linearRampToValueAtTime(0, at + 0.12);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + 0.14);
  }
}

let noise: AudioBuffer | null = null;
let lastClick = 0;

// A short mechanical tick, like the old mouse button or a key, when clicks are on. Several
// asking at once (a mouse press on a key that also clicks) make one tick, not a pile of them.
export function click(pitch = 1) {
  if (!getSettings().clicks) return;
  const now = performance.now();
  if (now - lastClick < 45) return;
  lastClick = now;
  const { ctx, out } = output();
  if (!noise) {
    const length = Math.floor(ctx.sampleRate * 0.03);
    noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  }
  const at = ctx.currentTime;
  // The snap of the plastic, kept low and soft rather than bright.
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1300 * pitch;
  filter.Q.value = 1.1;
  const top = ctx.createBiquadFilter();
  top.type = "lowpass";
  top.frequency.value = 2600;
  const gain = ctx.createGain();
  gain.gain.value = 0.9;
  source.connect(filter).connect(top).connect(gain).connect(out);
  source.start(at);
  // The body: a deep, round knock, the button bottoming out in its case.
  const knock = ctx.createOscillator();
  knock.type = "sine";
  knock.frequency.setValueAtTime(190 * pitch, at);
  knock.frequency.exponentialRampToValueAtTime(70, at + 0.05);
  const knockGain = ctx.createGain();
  knockGain.gain.setValueAtTime(0.0001, at);
  knockGain.gain.exponentialRampToValueAtTime(0.9, at + 0.003);
  knockGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
  knock.connect(knockGain).connect(out);
  knock.start(at);
  knock.stop(at + 0.08);
}

// ---------------------------------------------------------------- Typewriter

let hiss: AudioBuffer | null = null;

function whiteNoise(ctx: AudioContext) {
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return hiss;
}

// A burst of filtered noise with a fast decay: the building block of every mechanical sound.
function burst(ctx: AudioContext, out: AudioNode, at: number, o: { freq: number; q: number; gain: number; decay: number; type?: BiquadFilterType }) {
  const source = ctx.createBufferSource();
  source.buffer = whiteNoise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = o.type ?? "bandpass";
  filter.frequency.value = o.freq;
  filter.Q.value = o.q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(o.gain, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + o.decay);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random() * 0.8);
  source.stop(at + o.decay + 0.02);
}

function thump(ctx: AudioContext, out: AudioNode, at: number, from: number, to: number, level: number, decay: number) {
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + decay);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + decay + 0.01);
}

// The bell that rings as the carriage nears the end of a line.
function bell(ctx: AudioContext, out: AudioNode, at: number) {
  for (const [freq, level, decay] of [
    [2093, 0.22, 1.4],
    [5230, 0.06, 0.5],
    [3140, 0.05, 0.8],
  ]) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + decay + 0.02);
  }
}

// A typewriter, key by key: the type bar striking the platen, a heavier space bar, a
// softer backspace, and for Return the bell and the carriage ratcheting back. Each strike
// varies a little, as no two keys on a real machine sound the same.
export function typewriter(key: string) {
  if (!getSettings().clicks) return;
  const { ctx, out } = output();
  const at = ctx.currentTime + 0.002;
  const vary = 0.88 + Math.random() * 0.24;

  if (key === "Enter") {
    bell(ctx, out, at);
    // The carriage return: a run of ratchet clicks, quickening, then the stop.
    let t = at + 0.12;
    for (let i = 0; i < 14; i++) {
      burst(ctx, out, t, { freq: 3200 + Math.random() * 600, q: 2, gain: 0.35, decay: 0.012 });
      t += 0.028 - i * 0.0012;
    }
    burst(ctx, out, t + 0.01, { freq: 1500, q: 1.5, gain: 1.1, decay: 0.05 });
    thump(ctx, out, t + 0.01, 160, 60, 0.7, 0.08);
    return;
  }
  if (key === " ") {
    burst(ctx, out, at, { freq: 1800 * vary, q: 0.9, gain: 0.9, decay: 0.03 });
    thump(ctx, out, at, 140 * vary, 55, 0.9, 0.09);
    burst(ctx, out, at + 0.004, { freq: 600, q: 3, gain: 0.25, decay: 0.07 });
    return;
  }
  if (key === "Backspace") {
    burst(ctx, out, at, { freq: 2400 * vary, q: 1.2, gain: 0.6, decay: 0.02 });
    thump(ctx, out, at, 220, 90, 0.35, 0.04);
    return;
  }
  // An ordinary key: the sharp strike, the metal of the type bar ringing briefly, and the
  // knock of the platen behind it.
  burst(ctx, out, at, { freq: 3600 * vary, q: 0.7, gain: 1.5, decay: 0.012 });
  burst(ctx, out, at + 0.003, { freq: 1050 * vary, q: 7, gain: 0.55, decay: 0.06 });
  thump(ctx, out, at, 300 * vary, 80, 0.55, 0.045);
}
