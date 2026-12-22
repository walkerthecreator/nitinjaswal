import { SCREEN_H, SCREEN_W } from "../screen";

// The live desktop is laid out in screen pixels and scaled by `px` CSS pixels each.
// In landscape it uses exactly the scale and crop of the camera's last frame (the 512 x 342
// screen covers the viewport, centred and anchored to the top), so the hand-off is seamless.
// On a phone, either way up, the screen would be too small to use, so the desktop takes over
// the whole viewport at its own, readable scale.
export type Metrics = {
  px: number;
  width: number; // visible width, in screen pixels
  height: number; // visible height, in screen pixels
  ox: number; // how many screen pixels of the 512-wide screen are cropped off the left
  compact: boolean;
};

// How many CSS pixels each screen pixel takes once the camera has arrived on a wide view:
// the screen fills nearly the whole height. Bitmap patterns are crispest at a whole number of
// device pixels per screen pixel, so snap down to one when that costs little; when it would
// leave the screen much smaller (a 1x display, say), keep the exact size instead.
export function restingScale(vw: number, vh: number, dpr = 1) {
  const target = Math.min((0.92 * vh) / SCREEN_H, (0.94 * vw) / SCREEN_W);
  const snapped = Math.floor(target * dpr) / dpr;
  return snapped >= 0.85 * target ? snapped : target;
}

// Portrait, or a phone on its side.
export const isCompact = (vw: number, vh: number) => vw < vh || vh < 500;

export function desktopMetrics(vw: number, vh: number): Metrics {
  if (!isCompact(vw, vh)) {
    const px = Math.max(vw / SCREEN_W, vh / SCREEN_H);
    const width = vw / px;
    return { px, width, height: vh / px, ox: (SCREEN_W - width) / 2, compact: false };
  }
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  // About 240 screen pixels across in portrait, 230 down in landscape; tablets get more room
  // rather than giant pixels.
  const want = vw < vh ? Math.min(2, Math.max(1.5, vw / 240)) : Math.max(1.25, vh / 230);
  // Snap to whole device pixels on dense screens; at 1x that would overshoot, so don't.
  const px = dpr >= 2 ? Math.round(want * dpr) / dpr : want;
  return { px, width: vw / px, height: vh / px, ox: 0, compact: true };
}

// A length in screen pixels, as CSS.
export const u = (n: number) => `calc(var(--px) * ${n})`;
