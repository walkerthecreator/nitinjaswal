// Interstellar-style black hole: a tilted accretion disk whose far side is lensed up over
// the shadow and whose underside wraps beneath it. The static disk is painted once per
// resize (with a cheap bloom); only the orbiting streaks redraw each frame.

type Geometry = { cx: number; cy: number; R: number; rIn: number; rOut: number; tilt: number };

const upperArcRy = (g: Geometry, r: number) => g.rIn * 1.02 + (r - g.rIn) * 0.3;
const lowerArcRy = (g: Geometry, r: number) => g.rIn * 0.97 + (r - g.rIn) * 0.14;

function diskColor(t: number, alpha: number) {
  const green = Math.round(246 - t * 60);
  const blue = Math.round(232 - t * 120);
  return `rgba(255,${green},${blue},${alpha.toFixed(3)})`;
}

// Doppler beaming: the approaching (left) side of the disk is brighter.
function diskGradient(ctx: CanvasRenderingContext2D, g: Geometry, r: number, t: number, alpha: number) {
  const gradient = ctx.createLinearGradient(g.cx - r, 0, g.cx + r, 0);
  gradient.addColorStop(0, diskColor(t, Math.min(1, alpha * 1.35)));
  gradient.addColorStop(0.5, diskColor(t, alpha));
  gradient.addColorStop(1, diskColor(t, alpha * 0.5));
  return gradient;
}

function paintDisk(ctx: CanvasRenderingContext2D, width: number, height: number, g: Geometry) {
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  const rings = 120;
  const ringWidth = (g.rOut - g.rIn) / rings;

  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 160; i++) {
    const x = random() * width;
    const y = random() * height;
    if (Math.hypot(x - g.cx, (y - g.cy) * 2.2) < g.rOut * 0.9) continue;
    ctx.fillStyle = `rgba(255,255,255,${(0.12 + random() * 0.5).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + random() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const r = g.rIn + (g.rOut - g.rIn) * t;
    ctx.strokeStyle = diskGradient(ctx, g, r, t, 0.005 + 0.34 * Math.pow(1 - t, 4.2));
    ctx.lineWidth = ringWidth * 1.3;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, r, upperArcRy(g, r), 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < rings * 0.3; i++) {
    const t = i / (rings - 1);
    const r = g.rIn + (g.rOut - g.rIn) * t;
    ctx.strokeStyle = diskGradient(ctx, g, r, t, 0.004 + 0.2 * Math.pow(1 - t / 0.3, 3));
    ctx.lineWidth = ringWidth * 1.2;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, r, lowerArcRy(g, r), 0, 0, Math.PI);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.R, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = "rgba(255,248,236,0.95)";
  ctx.lineWidth = Math.max(1.2, g.R * 0.022);
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.R * 1.02, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,226,180,0.25)";
  ctx.lineWidth = g.R * 0.06;
  ctx.beginPath();
  ctx.arc(g.cx, g.cy, g.R * 1.06, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const r = g.rIn + (g.rOut - g.rIn) * t;
    ctx.strokeStyle = diskGradient(ctx, g, r, t, 0.01 + 0.2 * Math.pow(1 - t, 1.7));
    ctx.lineWidth = ringWidth * 1.3;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, r, r * g.tilt, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
}

function bloom(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, width: number, height: number) {
  for (const [downscale, alpha] of [
    [6, 0.55],
    [20, 0.4],
  ]) {
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(source.width / downscale));
    small.height = Math.max(1, Math.round(source.height / downscale));
    const smallCtx = small.getContext("2d")!;
    smallCtx.imageSmoothingEnabled = true;
    smallCtx.drawImage(source, 0, 0, small.width, small.height);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(small, 0, 0, width, height);
    ctx.restore();
  }
}

export function mountBlackHole(container: HTMLElement) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const disk = document.createElement("canvas");
  const streaks = document.createElement("canvas");
  for (const canvas of [disk, streaks]) {
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);
  }

  let geometry: Geometry = { cx: 0, cy: 0, R: 1, rIn: 1, rOut: 1, tilt: 0.1 };
  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles: { r: number; th: number; len: number; a: number }[] = [];

  const layout = () => {
    width = container.clientWidth;
    height = container.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const mobile = width < 768;
    const R = mobile ? Math.min(width * 0.17, height * 0.16) : Math.min(width * 0.085, height * 0.17);
    geometry = { cx: width / 2, cy: height * 0.52, R, rIn: R * 1.05, rOut: R * (mobile ? 4.2 : 4), tilt: 0.06 };
    for (const canvas of [disk, streaks]) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const scratch = document.createElement("canvas");
    scratch.width = disk.width;
    scratch.height = disk.height;
    const scratchCtx = scratch.getContext("2d")!;
    scratchCtx.scale(dpr, dpr);
    paintDisk(scratchCtx, width, height, geometry);

    const diskCtx = disk.getContext("2d")!;
    diskCtx.setTransform(1, 0, 0, 1, 0, 0);
    diskCtx.clearRect(0, 0, disk.width, disk.height);
    diskCtx.drawImage(scratch, 0, 0);
    bloom(diskCtx, scratch, disk.width, disk.height);

    let seed = 5;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    particles = Array.from({ length: mobile ? 26 : 46 }, () => {
      const depth = Math.pow(random(), 1.6);
      return {
        r: geometry.rIn + (geometry.rOut - geometry.rIn) * depth * 0.8,
        th: random() * Math.PI * 2,
        len: 0.08 + random() * 0.22,
        a: 0.15 + random() * 0.35,
      };
    });
  };

  const diskPoint = (r: number, th: number): [number, number] => {
    const s = Math.sin(th);
    const y = s >= 0 ? geometry.cy + r * geometry.tilt * s : geometry.cy + upperArcRy(geometry, r) * s;
    return [geometry.cx + r * Math.cos(th), y];
  };

  let frame = 0;
  let lastTime = performance.now();
  let visible = true;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const ctx = streaks.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (const p of particles) {
      p.th -= dt * 0.9 * Math.pow(geometry.rIn / p.r, 1.5);
      const steps = 8;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const [x, y] = diskPoint(p.r, p.th + (p.len * i) / steps);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const front = Math.sin(p.th) >= 0;
      const [x, y] = diskPoint(p.r, p.th);
      if (!front && Math.hypot(x - geometry.cx, y - geometry.cy) < geometry.R * 1.04) continue;
      ctx.strokeStyle = `rgba(255,240,220,${(p.a * (x < geometry.cx ? 1 : 0.6)).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    if (visible && !reducedMotion) frame = requestAnimationFrame(tick);
  };

  layout();
  const resizeObserver = new ResizeObserver(() => {
    layout();
    if (reducedMotion) tick(performance.now());
  });
  resizeObserver.observe(container);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !reducedMotion) {
      lastTime = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    }
  });
  intersectionObserver.observe(container);

  return () => {
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    disk.remove();
    streaks.remove();
  };
}
