"use client";

import { useState } from "react";

// When the text changes, the old one leaves upwards and the new one follows it in from below.
export default function Roll({ text }: { text: string }) {
  const [shown, setShown] = useState({ text, before: "", turn: 0 });
  if (text !== shown.text) setShown({ text, before: shown.text, turn: shown.turn + 1 });

  return (
    <span className="swarm-roll">
      <span key={shown.turn} data-roll={shown.turn ? "in" : undefined}>{shown.text}</span>
      {shown.turn > 0 && <span key={`out-${shown.turn}`} data-roll="out">{shown.before}</span>}
    </span>
  );
}
