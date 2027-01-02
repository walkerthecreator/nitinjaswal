import { forwardRef } from "react";
import type { AgentDefinition } from "./agents";

type FigmaCursorProps = {
  agent: AgentDefinition;
  statusRef?: React.Ref<HTMLSpanElement>;
  initialStatus?: string;
};

/**
 * Figma-style multiplayer cursor arrow + name badge.
 * Positioned by the parent RAF engine via transform: translate3d(...) on the outer div
 * so SVG contents never trigger repaint/layout churn.
 */
const FigmaCursor = forwardRef<HTMLDivElement, FigmaCursorProps>(
  function FigmaCursor({ agent, statusRef, initialStatus = "" }, ref) {
    const isLead = Boolean(agent.isLead);
    const arrowSize = isLead ? 19 : 15;

    return (
      <div
        ref={ref}
        aria-hidden="true"
        className="swarm-cursor-node pointer-events-none absolute left-0 top-0 select-none opacity-0"
        style={{
          zIndex: isLead ? 40 : 30,
          transform: "translate3d(-200px, -200px, 0)",
        }}
      >
        <svg
          width={arrowSize}
          height={arrowSize}
          viewBox="0 0 20 20"
          fill="none"
          className="block drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.22)]"
        >
          <path
            d="M3.2 2.4L16.8 9.2L10.3 10.9L8.4 17.3L3.2 2.4Z"
            fill={agent.color}
            stroke="#FFFFFF"
            strokeWidth={isLead ? "1.6" : "1.45"}
            strokeLinejoin="round"
          />
        </svg>

        <div
          className="absolute flex flex-col items-start gap-0.5 whitespace-nowrap"
          style={{
            left: isLead ? 14 : 11,
            top: isLead ? 14 : 11,
          }}
        >
          <span
            className="inline-flex items-center gap-1 rounded-full font-medium leading-none text-white shadow-[0_2px_8px_rgba(0,0,0,0.18)]"
            style={{
              backgroundColor: agent.color,
              fontSize: isLead ? 10.5 : 9.5,
              padding: isLead ? "3.5px 7.5px" : "2.5px 6px",
              letterSpacing: isLead ? "-0.01em" : "0.01em",
            }}
          >
            {isLead ? (
              <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
            ) : (
              <span className="opacity-75">
                {agent.parent === "claude" ? "C" : "X"}·
              </span>
            )}
            {agent.label}
          </span>

          <span
            ref={statusRef}
            className="rounded border border-black/10 bg-background/95 px-1.5 py-[1.5px] font-mono text-[9px] leading-none text-muted-foreground shadow-sm backdrop-blur-sm dark:border-white/10 dark:bg-stone-900/95"
            style={{
              display: initialStatus ? "inline-block" : "none",
            }}
          >
            {initialStatus}
          </span>
        </div>
      </div>
    );
  },
);

export default FigmaCursor;
