"use client";

import { REPLAY } from "./SwarmStage";

export default function ReplayButton() {
  const replay = () => {
    window.scrollTo({ top: 0, behavior: "instant" });
    window.dispatchEvent(new Event(REPLAY));
  };

  return (
    <button type="button" onClick={replay}>
      Watch it build again
    </button>
  );
}
