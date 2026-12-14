"use client";

import { useEffect, useRef, useState } from "react";

const INK: [number, number, number] = [0x14, 0x16, 0x15];
const PAPER: [number, number, number] = [0xe9, 0xec, 0xe8];

// Atkinson error diffusion, as on early one-bit screens: only 6/8 of the error is carried,
// which keeps highlights clean.
function atkinson(pixels: Uint8ClampedArray, width: number, height: number) {
  const lum = new Float32Array(width * height);
  for (let i = 0; i < lum.length; i++) {
    const l = (0.299 * pixels[i * 4] + 0.587 * pixels[i * 4 + 1] + 0.114 * pixels[i * 4 + 2]) / 255;
    lum[i] = (l - 0.5) * 1.15 + 0.5;
  }
  const spread = (x: number, y: number, error: number) => {
    if (x >= 0 && x < width && y < height) lum[y * width + x] += error;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const on = lum[i] > 0.5;
      const error = (lum[i] - (on ? 1 : 0)) / 8;
      spread(x + 1, y, error);
      spread(x + 2, y, error);
      spread(x - 1, y + 1, error);
      spread(x, y + 1, error);
      spread(x + 1, y + 1, error);
      spread(x, y + 2, error);
      const color = on ? PAPER : INK;
      pixels.set([color[0], color[1], color[2], 255], i * 4);
    }
  }
}

// An image redrawn in two colours, `cell` CSS pixels per dot, cropped like object-cover from the top.
export default function DitherImage({ src, alt, cell = 2 }: { src: string; alt: string; cell?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => setImage(img);
    img.src = `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=75`;
    return () => {
      img.onload = null;
    };
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx || !image) return;

    const draw = () => {
      const width = Math.max(1, Math.round(canvas.clientWidth / cell));
      const height = Math.max(1, Math.round(canvas.clientHeight / cell));
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const sw = width / scale;
      const sh = height / scale;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, (image.naturalWidth - sw) / 2, 0, sw, sh, 0, 0, width, height);
      const frame = ctx.getImageData(0, 0, width, height);
      atkinson(frame.data, width, height);
      ctx.putImageData(frame, 0, 0);
    };

    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, [image, cell]);

  return <canvas ref={canvasRef} role="img" aria-label={alt} className="mac-pixelated absolute inset-0 h-full w-full" />;
}
