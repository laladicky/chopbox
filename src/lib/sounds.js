// Short sounds for the rider and kitchen screens, made in the browser so there are no files to load.
import { useSyncExternalStore } from "react";

const MUTED_KEY = "cbx-sounds-muted";
const listeners = new Set();
let context = null;

function readMuted() {
  try {
    return window.localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

let muted = readMuted();

function getContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

// Browsers keep sound off until the page is touched, so get ready on the first tap.
window.addEventListener("pointerdown", () => {
  if (!muted) getContext();
}, { once: true });

function play(notes) {
  if (muted) return;
  try {
    const audio = getContext();
    // Still blocked: skip it, or it would play late on the next tap.
    if (!audio || audio.state !== "running") return;
    for (const { at, pitch, length, type = "sine", volume = 0.12 } of notes) {
      const start = audio.currentTime + at;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = pitch;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + length);
    }
  } catch {
    // Sound is a bonus and must never break the screen.
  }
}

export const playNewOrderChime = () => play([
  { at: 0, pitch: 659, length: 0.22 },
  { at: 0.12, pitch: 784, length: 0.22 },
  { at: 0.24, pitch: 1047, length: 0.4 },
]);

export const playChaChing = () => play([
  { at: 0, pitch: 1319, length: 0.09, type: "triangle" },
  { at: 0.1, pitch: 1976, length: 0.5, type: "triangle" },
  { at: 0.1, pitch: 2637, length: 0.45, volume: 0.06 },
]);

export function setSoundsMuted(next) {
  muted = next;
  try {
    window.localStorage.setItem(MUTED_KEY, next ? "1" : "0");
  } catch {
    // Keeps working for this visit when storage is blocked.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useSoundsMuted = () => useSyncExternalStore(subscribe, () => muted);
