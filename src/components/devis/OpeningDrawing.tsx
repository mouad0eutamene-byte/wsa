type Props = {
  widthM: number;
  heightM: number;
  barsAlongWidth: number;
  barsAlongHeight: number;
  variant?: "simple" | "sliding" | "door" | "veranda";
  className?: string;
};

/** Simple schematic of an aluminium opening for preview/print. */
export function OpeningDrawing({
  widthM,
  heightM,
  barsAlongWidth,
  barsAlongHeight,
  variant = "simple",
  className,
}: Props) {
  const w = Math.max(widthM, 0.1);
  const h = Math.max(heightM, 0.1);
  const aspect = w / h;
  const svgW = 160;
  const svgH = Math.round(svgW / Math.max(aspect, 0.35));
  const pad = 10;
  const innerW = svgW - pad * 2;
  const innerH = svgH - pad * 2;

  const vBars = Math.max(1, barsAlongWidth);
  const hBars = Math.max(1, barsAlongHeight);

  const verticalXs = Array.from({ length: Math.max(0, vBars - 1) }, (_, i) =>
    pad + ((i + 1) * innerW) / vBars,
  );
  const horizontalYs = Array.from({ length: Math.max(0, hBars - 1) }, (_, i) =>
    pad + ((i + 1) * innerH) / hBars,
  );

  return (
    <svg
      className={className}
      viewBox={`0 0 ${svgW} ${svgH}`}
      width={svgW}
      height={svgH}
      role="img"
      aria-label={`رسم ${widthM}×${heightM} م`}
    >
      <rect
        x={pad}
        y={pad}
        width={innerW}
        height={innerH}
        fill="#eef5fb"
        stroke="#1e3a5f"
        strokeWidth={2.5}
        rx={1}
      />
      {verticalXs.map((x, i) => (
        <line
          key={`v-${i}`}
          x1={x}
          y1={pad}
          x2={x}
          y2={pad + innerH}
          stroke="#3d7ea6"
          strokeWidth={variant === "sliding" ? 2 : 1.4}
        />
      ))}
      {horizontalYs.map((y, i) => (
        <line
          key={`h-${i}`}
          x1={pad}
          y1={y}
          x2={pad + innerW}
          y2={y}
          stroke="#3d7ea6"
          strokeWidth={1.4}
        />
      ))}
      {variant === "sliding" && (
        <path
          d={`M ${pad + 6} ${pad + innerH / 2} l 8 -4 l 0 8 z`}
          fill="#c9a227"
        />
      )}
      {variant === "door" && (
        <circle cx={pad + innerW - 10} cy={pad + innerH / 2} r={2.5} fill="#1e3a5f" />
      )}
      <text x={svgW / 2} y={svgH - 1} textAnchor="middle" fontSize="8" fill="#5a6573">
        {widthM.toFixed(2)} × {heightM.toFixed(2)} م
      </text>
    </svg>
  );
}
