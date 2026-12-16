"use client";

type MouthButtonProps = {
  open: number;
  teeth: boolean;
  mic: boolean;
  bars: boolean;
  label: string;
  width: string;
  onClick: () => void;
};

const MOUTH_BARS = [
  { x: 132, kind: 1, delay: "0.00s" },
  { x: 148, kind: 0, delay: "-0.17s" },
  { x: 164, kind: 2, delay: "-0.34s" },
  { x: 180, kind: 1, delay: "-0.51s" },
  { x: 196, kind: 0, delay: "-0.68s" },
  { x: 212, kind: 1, delay: "-0.85s" },
  { x: 228, kind: 2, delay: "-1.02s" },
  { x: 244, kind: 0, delay: "-1.19s" },
  { x: 260, kind: 1, delay: "-1.36s" },
] as const;

const TEETH_X = [87, 125, 163, 201, 239, 277];

export function MouthButton({
  open,
  teeth,
  mic,
  bars,
  label,
  width,
  onClick,
}: MouthButtonProps) {
  const clamped = Math.max(0.2, Math.min(1.15, open));
  const i = 26 + clamped * 36;
  const t = 130 - i;
  const b = 130 + i;
  const c = (h: number) => (h * 4) / 3;

  const inner = `M46,130C130,${130 - c(i)} 270,${130 - c(i)} 354,130C270,${130 + c(i)} 130,${130 + c(i)} 46,130Z`;
  const outer = `M8,130C66,${t + 18} 118,${t - 46} 168,${t - 46}C184,${t - 46} 193,${t - 36} 200,${t - 30}C207,${t - 36} 216,${t - 46} 232,${t - 46}C282,${t - 46} 334,${t + 18} 392,130C310,${130 + c(i + 44)} 90,${130 + c(i + 44)} 8,130Z`;
  const gl = `M96,${t + 22}C118,${t - 4} 138,${t - 20} 160,${t - 24}`;
  const tongue = b + 4;
  const ty = t - 34;

  const barDims = [
    { y: 138 - 22, h: 44 },
    { y: 138 - 14, h: 28 },
    { y: 138 - 8, h: 16 },
  ] as const;

  return (
    <button
      type="button"
      className="mouth block max-w-full rounded-[120px] border-0 bg-transparent p-0"
      aria-label={label}
      onClick={onClick}
      style={{ width }}
    >
      <svg
        viewBox="0 0 400 260"
        aria-hidden="true"
        className="block h-auto w-full overflow-visible"
      >
        <defs>
          <clipPath id="practice-mouth-inner">
            <path className="lip" d={inner} />
          </clipPath>
        </defs>
        <path className="lip" d={outer} fill="#D4220E" />
        <path className="lip" d={inner} fill="#3B0A1E" />
        <g clipPath="url(#practice-mouth-inner)">
          <ellipse cx="200" cy={tongue} rx="84" ry="34" fill="#FF7DAE" />
          <g opacity={teeth ? 1 : 0}>
            {TEETH_X.map((x) => (
              <rect
                key={x}
                x={x}
                y={ty}
                width="35"
                height="62"
                rx="11"
                fill="#fff"
              />
            ))}
          </g>
        </g>
        <path
          d={gl}
          fill="none"
          stroke="#F4664F"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <g
          opacity={mic ? 1 : 0}
          transform="translate(170 98) scale(2.5)"
          fill="none"
          stroke="#fff"
          strokeWidth="2.2"
          strokeLinecap="round"
        >
          <rect x="9" y="2.5" width="6" height="12" rx="3" fill="#fff" />
          <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3" />
        </g>
        <g opacity={bars ? 1 : 0}>
          {MOUTH_BARS.map((bar) => {
            const dim = barDims[bar.kind];
            return (
              <rect
                key={bar.x}
                className="mb"
                x={bar.x}
                y={dim.y}
                width="8"
                height={dim.h}
                rx="4"
                fill="#FFD64A"
                style={{ animationDelay: bar.delay }}
              />
            );
          })}
        </g>
      </svg>
    </button>
  );
}
