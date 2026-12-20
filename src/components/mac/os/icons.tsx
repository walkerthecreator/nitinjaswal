// One-bit icons on a 32 x 32 grid (cursors on 16 x 16). Strokes sit on half pixels so they
// render crisp. Selected icons invert, as they did on the original system.

type IconProps = { selected?: boolean; className?: string };

function Svg({ size = 32, selected, className, children }: IconProps & { size?: number; children: React.ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      style={{ ["--icon-fill" as string]: selected ? "var(--ink)" : "var(--paper)", ["--icon-line" as string]: selected ? "var(--paper)" : "var(--ink)" }}
    >
      {children}
    </svg>
  );
}

const stroke = { fill: "var(--icon-fill)", stroke: "var(--icon-line)", strokeWidth: 1 };
const line = { fill: "none", stroke: "var(--icon-line)", strokeWidth: 1 };

export function FolderIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M2.5 7.5h9l2 2h16v18h-27z" {...stroke} />
      <path d="M2.5 11.5h27" {...line} />
    </Svg>
  );
}

// Voyager, the browser: a globe with an orbit around it.
export function GlobeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="16" cy="16" r="10.5" {...stroke} />
      <ellipse cx="16" cy="16" rx="4.5" ry="10.5" {...line} />
      <path d="M5.5 16.5h21M7.5 10.5h17M7.5 22.5h17M16.5 5.5v21" {...line} />
      <ellipse cx="16" cy="16" rx="15" ry="4.5" transform="rotate(-24 16 16)" {...line} />
    </Svg>
  );
}

// The Tape Deck: a cassette, with its reel window and the trapezoid at the bottom.
export function CassetteIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 6.5h26v18h-26z" {...stroke} />
      <path d="M8.5 10.5h16v6h-16z" {...line} />
      <circle cx="12.5" cy="13.5" r="1.5" {...line} />
      <circle cx="20.5" cy="13.5" r="1.5" {...line} />
      <path d="M9.5 24.5l2-3h10l2 3M5.5 8.5h.5M27 8.5h.5" {...line} />
    </Svg>
  );
}

export function DocumentIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7.5 3.5h12l6 6v19h-18z" {...stroke} />
      <path d="M19.5 3.5v6h6M10 14.5h12M10 17.5h12M10 20.5h12M10 23.5h8" {...line} />
    </Svg>
  );
}

// A project: a document with a small picture on it.
export function ProjectIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7.5 3.5h12l6 6v19h-18z" {...stroke} />
      <path d="M19.5 3.5v6h6M10.5 12.5h12v10h-12z" {...line} />
      <path d="M11 22l4-5 3 3 2-2 3 4" {...line} />
    </Svg>
  );
}

export function TrashIcon({ full, ...props }: IconProps & { full?: boolean }) {
  return (
    <Svg {...props}>
      <path d="M13.5 3.5h5v3h-5z" {...stroke} />
      <path d="M6.5 6.5h19v3h-19z" {...stroke} />
      <path d={full ? "M8.5 9.5h15l-1 19h-13z" : "M9.5 9.5h13v19h-13z"} {...stroke} />
      <path d="M13 12.5v13M16 12.5v13M19 12.5v13" {...line} />
    </Svg>
  );
}

export function AlertIcon() {
  return (
    <Svg>
      <path d="M16 3.5l13 24h-26z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={1} />
      <path d="M15 11h2v9h-2zM15 22h2v2h-2z" fill="var(--ink)" />
    </Svg>
  );
}

export function ArrowCursor() {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M1.5 1.5v12l3-3 2.5 5 2-1-2.5-5h4z" fill="var(--ink)" stroke="var(--paper)" strokeWidth={1} />
    </svg>
  );
}

export function WatchCursor() {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M4.5 0.5h7v3h-7zM4.5 12.5h7v3h-7z" fill="var(--ink)" stroke="var(--paper)" strokeWidth={1} />
      <circle cx="8" cy="8" r="5.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth={1} />
      <path d="M8 8V4.5M8 8h2.5" fill="none" stroke="var(--ink)" strokeWidth={1} />
    </svg>
  );
}
