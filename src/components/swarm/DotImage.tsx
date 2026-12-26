"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

const CELL = 3;

// A screenshot drawn as halftone dots. Hovering or focusing opens the real one from the pointer;
// on touch screens it opens as it reaches the middle of the screen.
export default function DotImage({ src, alt }: { src: string; alt: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const photo = root?.querySelector("img");
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !photo || !ctx) return;

    const sample = document.createElement("canvas");
    const sampleCtx = sample.getContext("2d", { willReadFrequently: true })!;

    const draw = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!photo.complete || !photo.naturalWidth || !width) return;
      const cols = Math.round(width / CELL);
      const rows = Math.round(height / CELL);
      const cell = width / cols;
      sample.width = cols;
      sample.height = rows;
      const scale = Math.max(cols / photo.naturalWidth, rows / photo.naturalHeight);
      const drawn = photo.naturalWidth * scale;
      // Placed whole rather than cropped at the source: with a srcset, naturalWidth isn't in image pixels.
      sampleCtx.imageSmoothingQuality = "high";
      sampleCtx.drawImage(photo, (cols - drawn) / 2, 0, drawn, photo.naturalHeight * scale);
      const { data } = sampleCtx.getImageData(0, 0, cols, rows);

      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.scale(ratio, ratio);
      ctx.fillStyle = getComputedStyle(canvas).color;
      ctx.beginPath();
      const dark = document.documentElement.classList.contains("dark");
      for (let i = 0; i < cols * rows; i++) {
        const light = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
        const r = cell * 0.52 * Math.sqrt(dark ? 0.05 + light * 0.95 : 1 - light);
        if (r < 0.3) continue;
        const x = ((i % cols) + 0.5) * cell;
        const y = (Math.floor(i / cols) + 0.5) * cell;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    const aim = (event: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      root.style.setProperty("--x", `${event.clientX - rect.left}px`);
      root.style.setProperty("--y", `${event.clientY - rect.top}px`);
    };

    const resizes = new ResizeObserver(draw);
    const themes = new MutationObserver(draw);
    const middle = new IntersectionObserver(([entry]) => root.toggleAttribute("data-open", entry.isIntersecting), {
      rootMargin: "-38% 0px -38% 0px",
    });

    draw();
    photo.addEventListener("load", draw);
    root.addEventListener("pointerenter", aim);
    root.addEventListener("pointerleave", aim);
    resizes.observe(canvas);
    themes.observe(document.documentElement, { attributeFilter: ["class"] });
    if (window.matchMedia("(hover: none)").matches) middle.observe(root);

    return () => {
      photo.removeEventListener("load", draw);
      root.removeEventListener("pointerenter", aim);
      root.removeEventListener("pointerleave", aim);
      resizes.disconnect();
      themes.disconnect();
      middle.disconnect();
    };
  }, []);

  return (
    <div ref={rootRef} className="swarm-shot">
      <canvas ref={canvasRef} aria-hidden="true" />
      <Image src={src} alt={alt} fill sizes="(min-width: 768px) 460px, 100vw" loading="eager" />
    </div>
  );
}
