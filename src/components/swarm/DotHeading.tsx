import { GLYPH_ROWS, textCols, textPixels } from "./font";

// A section heading set in the same square block letters as the name.
export default function DotHeading({ id, children }: { id: string; children: string }) {
  const cols = textCols(children);

  return (
    <h2 id={id} className="swarm-heading">
      <span className="sr-only">{children}</span>
      <svg viewBox={`0 0 ${cols} ${GLYPH_ROWS}`} style={{ aspectRatio: `${cols} / ${GLYPH_ROWS}` }} aria-hidden="true">
        {textPixels(children).map(({ col, row }) => (
          <rect key={`${col}-${row}`} x={col} y={row} width={0.75} height={0.75} />
        ))}
      </svg>
    </h2>
  );
}
