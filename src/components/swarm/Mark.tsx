const FUSE = "M10.14 22.3L12.49 22.3Q13.12 22.3 13.51 21.93Q13.9 21.57 13.98 20.91L14.69 14.4L11.81 14.4L11.81 11.97L14.96 11.97L15.12 10.56Q15.32 8.87 16.37 7.93Q17.41 7 19.13 7.03L21.86 7.05L21.86 9.7L19.53 9.7Q18.85 9.7 18.46 10.07Q18.07 10.43 17.99 11.09L17.89 11.97L21.86 11.97L21.86 14.4L17.62 14.4L16.83 21.44Q16.63 23.16 15.6 24.08Q14.56 25 12.79 24.97L10.14 24.95L10.14 22.3Z";

/** A project's own logo, drawn the way its site draws it. Peek's orb looks around and blinks. */
export default function Mark({ project }: { project: string }) {
  if (project === "Peek") return <span className="swarm-mark swarm-orb" aria-hidden="true" />;
  if (project !== "Fleet" && project !== "Fuse") return null;

  return (
    <svg className="swarm-mark swarm-tile" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      {project === "Fuse" ? (
        <path d={FUSE} />
      ) : (
        <>
          <rect x="10" y="6" width="12" height="2" rx="1" />
          <rect x="8" y="10" width="16" height="2" rx="1" />
          <rect x="6" y="14" width="20" height="12" rx="3.6" />
        </>
      )}
    </svg>
  );
}
