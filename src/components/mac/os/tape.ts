// The Tape Deck's sound: three short original tunes, written as notes and played live
// through Web Audio with simple square and triangle voices, the way early computers made
// music. Nothing is downloaded. To play real recordings instead, swap this engine for an
// <audio> element; the deck only needs play, pause, stop, seek to zero and a position.

import { output } from "./system";

type Note = [pitch: number | null, beats: number]; // MIDI note number, or a rest
type Voice = { wave: OscillatorType; level: number; notes: Note[]; cutoff?: number };
export type Track = { title: string; bpm: number; voices: Voice[] };

// Chord tones for a bar, as offsets from its root.
const MAJOR = [0, 4, 7, 11];
const MINOR = [0, 3, 7, 10];

function bassEighths(roots: number[], bars = 2): Note[] {
  const notes: Note[] = [];
  for (let repeat = 0; repeat < bars; repeat++) {
    for (const root of roots) for (const step of [0, 12, 7, 12, 0, 12, 7, 12]) notes.push([root + step, 0.5]);
  }
  return notes;
}

// Launch Sequence: A minor, a bright square-wave lead over walking eighths.
const launchLead: Note[] = [
  [76, 1], [72, 0.5], [74, 0.5], [76, 1], [81, 1],
  [79, 1], [77, 0.5], [76, 0.5], [72, 2],
  [76, 1], [79, 1], [84, 1], [83, 0.5], [81, 0.5],
  [79, 1.5], [74, 0.5], [71, 2],
  [81, 1], [79, 0.5], [76, 0.5], [72, 1], [76, 1],
  [77, 1], [81, 1], [84, 1], [81, 1],
  [79, 0.5], [76, 0.5], [72, 1], [79, 0.5], [76, 0.5], [72, 1],
  [74, 1], [71, 1], [69, 2],
];

// Orbit: D major sevenths, a slow arpeggio drifting up and down over long bass notes.
function arpeggio(chords: [number, number[]][], bars = 2): Note[] {
  const order = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 1, 2, 3];
  const notes: Note[] = [];
  for (let repeat = 0; repeat < bars; repeat++) {
    for (const [root, shape] of chords) for (const i of order) notes.push([root + 12 + shape[i], 0.25]);
  }
  return notes;
}
const orbitChords: [number, number[]][] = [
  [62, MAJOR], [59, MINOR], [55, MAJOR], [57, MAJOR],
  [62, MAJOR], [59, MINOR], [55, MAJOR], [57, [0, 4, 7, 10]],
];

// Night Shift: E minor, a syncopated riff that follows the chords.
function riff(chords: [number, number[]][], bars = 2): Note[] {
  const notes: Note[] = [];
  for (let repeat = 0; repeat < bars; repeat++) {
    for (const [root, shape] of chords) {
      const third = shape[1];
      notes.push([root, 0.75], [root + 7, 0.25], [root + 12, 0.5], [root + third + 12, 0.5], [root + 7, 0.5], [null, 0.5], [root + 12, 0.5], [root + 7, 0.5]);
    }
  }
  return notes;
}
const nightChords: [number, number[]][] = [
  [76, MINOR], [72, MAJOR], [79, MAJOR], [74, MAJOR],
  [76, MINOR], [72, MAJOR], [74, MAJOR], [71, MAJOR],
];

export const TRACKS: Track[] = [
  {
    title: "Launch Sequence",
    bpm: 120,
    voices: [
      { wave: "square", level: 0.16, cutoff: 2600, notes: [...launchLead, ...launchLead] },
      { wave: "triangle", level: 0.3, notes: bassEighths([45, 41, 48, 43, 45, 41, 48, 43]) },
    ],
  },
  {
    title: "Orbit",
    bpm: 96,
    voices: [
      { wave: "triangle", level: 0.2, notes: arpeggio(orbitChords) },
      { wave: "square", level: 0.07, cutoff: 900, notes: [...orbitChords, ...orbitChords].map(([root]): Note => [root - 24, 4]) },
    ],
  },
  {
    title: "Night Shift",
    bpm: 132,
    voices: [
      { wave: "square", level: 0.13, cutoff: 2200, notes: riff(nightChords) },
      { wave: "triangle", level: 0.3, notes: bassEighths(nightChords.map(([root]) => root - 36)) },
    ],
  },
];

export function trackLength(track: Track) {
  const beats = Math.max(...track.voices.map((voice) => voice.notes.reduce((sum, [, b]) => sum + b, 0)));
  return (beats * 60) / track.bpm;
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export function createTapeDeck() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let hiss: AudioBufferSourceNode | null = null;
  let hissGain: GainNode | null = null;
  let playing: OscillatorNode[] = [];
  let startedAt = 0; // context time the current run started
  let offset = 0; // seconds into the track when it started
  let running = false;
  let volume = 0.7;

  // Played through the system's output, so the Control Panel's volume applies too.
  const audio = () => {
    const system = output();
    if (!master || ctx !== system.ctx) {
      ctx = system.ctx;
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(system.out);
    }
    return { ctx: system.ctx, master };
  };

  const silence = () => {
    for (const osc of playing) {
      try {
        osc.stop();
      } catch {
        // Already stopped.
      }
      osc.disconnect();
    }
    playing = [];
    hiss?.stop();
    hiss?.disconnect();
    hiss = null;
  };

  // A faint bed of tape hiss while the tape runs.
  const startHiss = () => {
    const { ctx, master } = audio();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hiss = ctx.createBufferSource();
    hiss.buffer = buffer;
    hiss.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 5000;
    hissGain = ctx.createGain();
    hissGain.gain.value = 0.012;
    hiss.connect(filter).connect(hissGain).connect(master);
    hiss.start();
  };

  return {
    get playing() {
      return running;
    },

    position() {
      if (!running || !ctx) return offset;
      return offset + (ctx.currentTime - startedAt);
    },

    play(track: Track, from = 0) {
      const { ctx, master } = audio();
      silence();
      void ctx.resume();
      offset = from;
      startedAt = ctx.currentTime + 0.05;
      running = true;
      const beat = 60 / track.bpm;
      for (const voice of track.voices) {
        let output: AudioNode = master;
        if (voice.cutoff) {
          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.value = voice.cutoff;
          filter.connect(master);
          output = filter;
        }
        let t = 0;
        for (const [pitch, beats] of voice.notes) {
          const length = beats * beat;
          if (pitch !== null && t + length > from) {
            const at = startedAt + Math.max(0, t - from);
            const end = startedAt + (t + length - from) - 0.01;
            const osc = ctx.createOscillator();
            osc.type = voice.wave;
            osc.frequency.value = hz(pitch);
            const env = ctx.createGain();
            env.gain.setValueAtTime(0, at);
            env.gain.linearRampToValueAtTime(voice.level, at + 0.006);
            env.gain.setTargetAtTime(voice.level * 0.6, at + 0.02, 0.08);
            env.gain.setTargetAtTime(0, Math.max(at + 0.03, end - 0.03), 0.015);
            osc.connect(env).connect(output);
            osc.start(at);
            osc.stop(end + 0.08);
            playing.push(osc);
          }
          t += length;
        }
      }
      startHiss();
    },

    pause() {
      if (!running) return;
      offset = this.position();
      running = false;
      silence();
    },

    stop() {
      running = false;
      offset = 0;
      silence();
    },

    // The clunk of a deck's piano-key buttons.
    click() {
      const { ctx, master } = audio();
      void ctx.resume();
      const length = Math.floor(ctx.sampleRate * 0.03);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 4);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1800;
      const gain = ctx.createGain();
      gain.gain.value = 0.5;
      source.connect(filter).connect(gain).connect(master);
      source.start();
    },

    setVolume(value: number) {
      volume = value;
      if (master && ctx) master.gain.setTargetAtTime(value, ctx.currentTime, 0.02);
    },

    dispose() {
      silence();
      running = false;
      // The audio itself is the system's, shared: only let go of this deck's part of it.
      master?.disconnect();
      master = null;
      ctx = null;
      master = null;
    },
  };
}

export type TapeDeck = ReturnType<typeof createTapeDeck>;
