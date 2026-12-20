"use client";

import { useState } from "react";
import ShaderCanvas from "./ShaderCanvas";
import { ditherShader, flowShader, horizonShader, silkShader } from "./shaders";

const shaders = [
  { name: "silk", fragment: silkShader },
  { name: "horizon", fragment: horizonShader },
  { name: "dither", fragment: ditherShader },
  { name: "flow", fragment: flowShader },
];

// One shader panel; clicking it cycles through the others. Always rendered dark, like a piece of media.
export default function ShaderBanner() {
  const [index, setIndex] = useState(0);
  const shader = shaders[index];

  return (
    <button
      type="button"
      onClick={() => setIndex((index + 1) % shaders.length)}
      aria-label={`Shader: ${shader.name}. Click to change.`}
      className="dark group relative block aspect-[2/1] w-full overflow-hidden rounded-2xl bg-black ring-1 ring-black/5 dark:ring-white/10"
    >
      <ShaderCanvas key={shader.name} fragment={shader.fragment} className="absolute inset-0 h-full w-full" />
      <span className="absolute bottom-3 left-4 font-mono text-[10.5px] text-white/45">
        {String(index + 1).padStart(2, "0")} / {shader.name}
      </span>
      <span className="absolute bottom-3 right-4 font-mono text-[10.5px] text-white/0 transition-colors group-hover:text-white/45">
        click to change
      </span>
    </button>
  );
}
