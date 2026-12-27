import { fleet } from "./ships";

const moon = [
  "     ##      ",
  "   ###       ",
  "  ###        ",
  " ####        ",
  " ####        ",
  "#####        ",
  "#####        ",
  "######       ",
  " ######      ",
  " #######     ",
  "  #########  ",
  "   #######   ",
  "     ###     ",
];
const sun = [
  "     ###     ",
  "   #######   ",
  "  #########  ",
  " ########### ",
  " ########### ",
  "#############",
  "#############",
  "#############",
  " ########### ",
  " ########### ",
  "  #########  ",
  "   #######   ",
  "     ###     ",
];
const cloud = [
  "     ####           ",
  "  ########  ###     ",
  "################### ",
];

const stars = [
  [12, 20], [28, 46], [9, 66], [40, 12], [47, 60], [196, 52], [214, 40], [228, 62],
  [203, 6], [232, 16], [188, 24], [150, 66], [100, 64], [70, 68], [172, 58],
];

// Everything is measured in dots. This one is the row the water starts on.
const SEA = 95;
const ripples = [
  "4 14 8 11 3 17 7 21",
  "3 19 7 13 5 24",
  "6 23 2 17 4 27",
  "4 31 6 22 3 25",
  "3 27 5 38 2 33",
  "2 43 6 35",
];

const convoy = [
  { name: "Tugboat", x: 14 },
  { name: "Cruise ship", x: 66 },
  { name: "Sailboat", x: 140 },
  { name: "Cargo ship", x: 182 },
  { name: "Trawler", x: 252 },
].map(({ name, x }) => ({ x, art: fleet.find((ship) => ship.name === name)!.art }));
// The line of ships repeats after this many dots. The sail in swarm.css moves by the same number.
const LAP = 300;

// The outline of every run of `mark`. The dots come from the pattern it is filled with.
const runs = (art: string[], mark: string) =>
  art
    .flatMap((row, y) => [...row.matchAll(new RegExp(`\\${mark}+`, "g"))].map((run) => ({ x: run.index, y, n: run[0].length })))
    .map(({ x, y, n }) => `M${x} ${y}h${n}v1h-${n}z`)
    .join("");

// Ships leaving under the moon, or under the sun in the light theme. The scene is drawn in the middle
// and carries on past both sides, so it fills any window.
export default function Harbour() {
  return (
    <div className="swarm-harbour" aria-hidden="true">
      <svg className="swarm-moon" viewBox="0 0 13 13">
        <path className="swarm-night" d={runs(moon, "#")} fill="url(#dot)" />
        <path className="swarm-day" d={runs(sun, "#")} fill="url(#dot)" />
      </svg>

      <svg className="swarm-convoy" viewBox="0 0 240 124">
        <defs>
          <pattern id="dot" width="1" height="1" patternUnits="userSpaceOnUse">
            <rect width="0.8" height="0.8" fill="currentColor" />
          </pattern>
          <pattern id="trim" width="1" height="1" patternUnits="userSpaceOnUse">
            <rect className="swarm-trim" width="0.8" height="0.8" />
          </pattern>
          <g id="convoy">
            {convoy.map(({ x, art }) => (
              <g key={x} transform={`translate(${x} ${SEA + 2 - art.length})`}>
                <path d={runs(art, "#")} fill="url(#dot)" />
                <path d={runs(art, "+")} fill="url(#trim)" />
              </g>
            ))}
          </g>
        </defs>
        {[-2, -1, 0, 1].map((lap) => (
          <use key={lap} href="#convoy" x={lap * LAP} />
        ))}
      </svg>

      <svg viewBox="0 0 240 124">
        <defs>
          <path id="stars" d={stars.map(([x, y]) => `M${x} ${y}h.8v.8h-.8z`).join("")} />
          <g id="clouds" fill="url(#dot)">
            <path d={runs(cloud, "#")} transform="translate(8 40)" />
            <path d={runs(cloud, "#")} transform="translate(206 56)" />
          </g>
        </defs>
        {[-240, 0, 240].map((x) => (
          <g key={x} fill="currentColor">
            <use className="swarm-night" href="#stars" x={x} opacity={0.4} />
            <use className="swarm-day" href="#clouds" x={x} opacity={0.3} />
          </g>
        ))}
        <g stroke="url(#dot)">
          <path d={`M-480 ${SEA + 0.5}H720`} opacity={0.45} />
          {ripples.map((dashes, i) => (
            <path
              key={dashes}
              d={`M-480 ${SEA + [2, 4, 7, 11, 16, 22][i] + 0.5}H720`}
              strokeDasharray={dashes}
              opacity={0.34 - i * 0.045}
            />
          ))}
        </g>
      </svg>

      {/* What the moon leaves on the water. */}
      <svg className="swarm-glint" viewBox="0 0 13 29">
        <path d="M2 2h9v1h-9zM4 4h6v1h-6zM2 6h8v1h-8zM5 9h4v1h-4zM3 12h6v1h-6zM5 16h3v1h-3z" fill="url(#dot)" />
      </svg>
    </div>
  );
}
