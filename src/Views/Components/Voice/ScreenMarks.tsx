import type { CSSProperties } from "react";

import type { PlacedMark } from "@/Application/Ports/Interfaces/PlacedMark";
import type { DesktopMarkColor } from "@/Application/Ports/Types/DesktopMarkColor";

/** Bright enough over light and dark screens, each with a dark edge so it reads on its own color. */
const INK: Readonly<Record<DesktopMarkColor, string>> = { red: "oklch(0.65 0.23 29)", yellow: "oklch(0.89 0.18 95)", green: "oklch(0.77 0.2 148)", blue: "oklch(0.62 0.2 255)" };
const ON_INK: Readonly<Record<DesktopMarkColor, string>> = { red: "oklch(1 0 0)", yellow: "oklch(0.22 0 0)", green: "oklch(0.22 0 0)", blue: "oklch(1 0 0)" };
const STROKE = 3;
const HALO = "oklch(0 0 0 / 0.55)";
const BUBBLE_RADIUS = 15;
const HEAD_LENGTH = 16;
const HEAD_WIDTH = 12;
const STAGGER_S = 0.18;

/** Drawn on the glow in its CSS pixels, each with a thin dark halo so it reads over any picture. */
export function ScreenMarks({ marks }: { readonly marks: readonly PlacedMark[] })
{
  return (
    <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" data-testid="screen-marks" aria-hidden="true">
      {marks.map((mark, index) => (
        <g key={index} className="droppy-mark" style={{ "--droppy-mark-delay": `${index * STAGGER_S}s` } as CSSProperties}>
          <Mark mark={mark} />
        </g>
      ))}
    </svg>
  );
}

function Mark({ mark }: { readonly mark: PlacedMark })
{
  const ink = INK[mark.color];

  switch (mark.shape) {
    case "box":
      return (
        <g>
          {mark.fill === true && <rect className="droppy-mark-fill" x={mark.x} y={mark.y} width={mark.width ?? 0} height={mark.height ?? 0} rx={6} fill={ink} fillOpacity={0.18} />}
          <rect className="droppy-mark-stroke" pathLength={1} x={mark.x} y={mark.y} width={mark.width ?? 0} height={mark.height ?? 0} rx={6} fill="none" stroke={HALO} strokeWidth={STROKE + 3} />
          <rect
            className="droppy-mark-stroke"
            pathLength={1}
            x={mark.x}
            y={mark.y}
            width={mark.width ?? 0}
            height={mark.height ?? 0}
            rx={6}
            fill="none"
            stroke={ink}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
        </g>
      );

    case "ellipse": {
      const width = mark.width ?? 0;
      const height = mark.height ?? 0;
      // A little larger than what it rings, so the line does not cover it.
      const rx = width / 2 + 8;
      const ry = height / 2 + 8;
      const cx = mark.x + width / 2;
      const cy = mark.y + height / 2;

      return (
        <g transform={`rotate(-2 ${cx} ${cy})`}>
          <ellipse className="droppy-mark-stroke" pathLength={1} cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={HALO} strokeWidth={STROKE + 3} />
          <ellipse className="droppy-mark-stroke" pathLength={1} cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={ink} strokeWidth={STROKE} strokeLinecap="round" />
        </g>
      );
    }

    case "arrow":
      return <Arrow mark={mark} ink={ink} />;
    case "number":
      return (
        <g className="droppy-mark-pop">
          <circle cx={mark.x} cy={mark.y} r={BUBBLE_RADIUS + 2} fill={HALO} />
          <circle cx={mark.x} cy={mark.y} r={BUBBLE_RADIUS} fill={ink} stroke="oklch(1 0 0)" strokeWidth={2} />
          <text x={mark.x} y={mark.y} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={700} fill={ON_INK[mark.color]}>
            {mark.number ?? 1}
          </text>
        </g>
      );
    case "label":
      return (
        <foreignObject x={mark.x} y={mark.y} width={360} height={80} className="droppy-mark-note overflow-visible">
          <span className="droppy-mark-label inline-block max-w-[340px] rounded-md px-2 py-1 text-sm font-semibold leading-snug text-white" style={{ borderLeft: `3px solid ${ink}` }}>
            {mark.text}
          </span>
        </foreignObject>
      );
  }
}

function Arrow({ mark, ink }: { readonly mark: PlacedMark; readonly ink: string })
{
  const toX = mark.toX ?? mark.x;
  const toY = mark.toY ?? mark.y;
  const length = Math.max(1, Math.hypot(toX - mark.x, toY - mark.y));
  const ux = (toX - mark.x) / length;
  const uy = (toY - mark.y) / length;
  const head = Math.min(HEAD_LENGTH, length * 0.6);
  const baseX = toX - ux * head;
  const baseY = toY - uy * head;
  const half = HEAD_WIDTH / 2;
  const points = `${toX},${toY} ${baseX - uy * half},${baseY + ux * half} ${baseX + uy * half},${baseY - ux * half}`;

  return (
    <g>
      <line className="droppy-mark-stroke" pathLength={1} x1={mark.x} y1={mark.y} x2={baseX} y2={baseY} stroke={HALO} strokeWidth={STROKE + 3} strokeLinecap="round" />
      <line className="droppy-mark-stroke" pathLength={1} x1={mark.x} y1={mark.y} x2={baseX} y2={baseY} stroke={ink} strokeWidth={STROKE} strokeLinecap="round" />
      <g className="droppy-mark-head">
        <polygon points={points} fill={HALO} stroke={HALO} strokeWidth={3} strokeLinejoin="round" />
        <polygon points={points} fill={ink} />
      </g>
    </g>
  );
}
