import { GLYPH_ROWS, textCols, textPixels } from "./font";

// A section heading set in the same dot matrix letters as the name.
export default function DotHeading({ id, children }: { id: string; children: string }) {
  const cols = textCols(children);

  return (
    <h2 id={id} className="swarm-heading">
      <span className="sr-only">{children}</span>
      <svg viewBox={`0 0 ${cols} ${GLYPH_ROWS}`} style={{ aspectRatio: `${cols} / ${GLYPH_ROWS}` }} aria-hidden="true">
        {textPixels(children).map(({ col, row }) => (
          <circle key={`${col}-${row}`} cx={col + 0.5} cy={row + 0.5} r={0.43} />
        ))}
      </svg>
    </h2>
  );
}
