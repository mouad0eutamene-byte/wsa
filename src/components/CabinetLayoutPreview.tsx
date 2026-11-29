"use client";

import { useMemo, useState } from "react";
import type {
  CabinetBand,
  CabinetInstance,
  KitchenLayoutV2,
  KitchenWall,
} from "@/lib/cabinet/types";
import { BAND_LABELS } from "@/lib/cabinet/types";
import { computeWallFrames, wallPolylinePoints } from "@/lib/cabinet";

type Props = {
  layout: KitchenLayoutV2;
  selectedId: string | null;
  selectedWallId: string | null;
  bandFilter: CabinetBand | "all";
  onSelect: (id: string) => void;
  onSelectWall?: (id: string) => void;
  className?: string;
  showElevation?: boolean;
};

function rightAxis(yaw: number) {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}
function forwardAxis(yaw: number) {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

function cabinetPath(c: CabinetInstance) {
  const yaw = c.pose.rotation[1] ?? 0;
  const R = rightAxis(yaw);
  const F = forwardAxis(yaw);
  const cx = c.pose.position[0];
  const cz = c.pose.position[2];
  const hw = c.dimensions.width / 2;
  const hd = c.dimensions.depth / 2;
  const corners = [
    { x: cx - hw * R.x - hd * F.x, z: cz - hw * R.z - hd * F.z },
    { x: cx + hw * R.x - hd * F.x, z: cz + hw * R.z - hd * F.z },
    { x: cx + hw * R.x + hd * F.x, z: cz + hw * R.z + hd * F.z },
    { x: cx - hw * R.x + hd * F.x, z: cz - hw * R.z + hd * F.z },
  ];
  const d =
    corners.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.z}`).join(" ") +
    " Z";
  return { d, cx, cz };
}

const BAND_CLASS: Record<CabinetBand, string> = {
  bas: "band-bas",
  haut: "band-haut",
  doubleur: "band-doubleur",
};

export function CabinetLayoutPreview({
  layout,
  selectedId,
  selectedWallId,
  bandFilter,
  onSelect,
  onSelectWall,
  className,
  showElevation = true,
}: Props) {
  const [elevWallId, setElevWallId] = useState<string | null>(null);

  const walls = layout.walls;
  const cabinets = useMemo(() => {
    if (bandFilter === "all") return layout.cabinets;
    return layout.cabinets.filter((c) => c.band === bandFilter);
  }, [layout.cabinets, bandFilter]);

  const { paths, wallLines, viewBox } = useMemo(() => {
    const frames = computeWallFrames(walls);
    const poly = wallPolylinePoints(walls);
    const wallLines = frames.map((f) => ({
      id: f.wall.id,
      d: `M ${f.origin.x} ${f.origin.z} L ${f.end.x} ${f.end.z}`,
      label: f.wall.label ?? f.wall.id.slice(0, 6),
      mx: (f.origin.x + f.end.x) / 2,
      mz: (f.origin.z + f.end.z) / 2,
    }));

    const paths = cabinets.map((c) => {
      const { d, cx, cz } = cabinetPath(c);
      return {
        id: c.id,
        d,
        cx,
        cz,
        band: c.band,
        label: `${BAND_LABELS[c.band][0]}${Math.round(c.dimensions.width * 100)}`,
      };
    });

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const consider = (x: number, z: number) => {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    };
    for (const p of poly) consider(p.x, p.z);
    for (const c of cabinets) {
      const yaw = c.pose.rotation[1] ?? 0;
      const R = rightAxis(yaw);
      const F = forwardAxis(yaw);
      const hw = c.dimensions.width / 2;
      const hd = c.dimensions.depth / 2;
      for (const sx of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          consider(
            c.pose.position[0] + sx * hw * R.x + sz * hd * F.x,
            c.pose.position[2] + sx * hw * R.z + sz * hd * F.z,
          );
        }
      }
    }
    if (!Number.isFinite(minX)) {
      return { paths, wallLines, viewBox: "-0.5 -0.5 4 3" };
    }
    const pad = 0.5;
    const viewBox = `${minX - pad} ${minZ - pad} ${maxX - minX + pad * 2} ${maxZ - minZ + pad * 2}`;
    return { paths, wallLines, viewBox };
  }, [walls, cabinets]);

  const elevWall: KitchenWall | undefined =
    walls.find((w) => w.id === (elevWallId ?? selectedWallId)) ?? walls[0];

  const elevModules = useMemo(() => {
    if (!elevWall) return [];
    return layout.cabinets
      .filter((c) => c.wallId === elevWall.id)
      .sort((a, b) => a.offsetAlongWallM - b.offsetAlongWallM);
  }, [layout.cabinets, elevWall]);

  if (walls.length === 0) {
    return (
      <div
        className={`cabinet-layout-preview cabinet-layout-preview--empty ${className ?? ""}`}
      >
        <p className="muted">Ajoutez des murs pour commencer.</p>
      </div>
    );
  }

  const elevH = 3.2;
  const elevW = elevWall?.lengthM ?? 3;

  return (
    <div className={`cabinet-layout-preview ${className ?? ""}`}>
      <svg
        viewBox={viewBox}
        className="cabinet-layout-preview__svg"
        role="img"
        aria-label="Plan cuisine (vue du dessus)"
      >
        <defs>
          <pattern
            id="cab-grid"
            width="0.5"
            height="0.5"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 0.5 0 L 0 0 0 0.5"
              fill="none"
              stroke="#c5ced9"
              strokeWidth="0.01"
            />
          </pattern>
        </defs>
        <rect
          x={viewBox.split(" ")[0]}
          y={viewBox.split(" ")[1]}
          width={viewBox.split(" ")[2]}
          height={viewBox.split(" ")[3]}
          fill="url(#cab-grid)"
        />
        {wallLines.map((w) => (
          <g key={w.id}>
            <path
              d={w.d}
              className={`cabinet-layout-preview__wall${
                w.id === selectedWallId ? " is-selected" : ""
              }`}
              onClick={() => {
                onSelectWall?.(w.id);
                setElevWallId(w.id);
              }}
            />
            <text
              x={w.mx}
              y={w.mz}
              className="cabinet-layout-preview__wall-label"
              textAnchor="middle"
            >
              {w.label}
            </text>
          </g>
        ))}
        {paths.map((p) => {
          const selected = p.id === selectedId;
          return (
            <g key={p.id}>
              <path
                d={p.d}
                className={`cabinet-layout-preview__cab ${BAND_CLASS[p.band]}${
                  selected ? " is-selected" : ""
                }`}
                onClick={() => onSelect(p.id)}
              />
              <text
                x={p.cx}
                y={p.cz}
                className="cabinet-layout-preview__label"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>

      {showElevation && elevWall && (
        <div className="cabinet-layout-preview__elev">
          <p className="cabinet-layout-preview__elev-title muted">
            Élévation — {elevWall.label ?? "mur"} (profondeurs haut / doubleur)
          </p>
          <svg
            viewBox={`-0.15 -0.15 ${elevW + 0.3} ${elevH + 0.3}`}
            className="cabinet-layout-preview__elev-svg"
            role="img"
            aria-label="Élévation bande"
          >
            <line
              x1={0}
              y1={elevH}
              x2={elevW}
              y2={elevH}
              stroke="#94a3b8"
              strokeWidth={0.02}
            />
            {elevModules.map((c) => {
              const yBottom =
                elevH - (c.pose.position[1] - c.dimensions.height / 2);
              const yTop = yBottom - c.dimensions.height;
              // depth shown as stroke weight / inset from wall (y=elevH is floor in elev? we use Y up flipped)
              const depthInset = Math.min(0.25, c.dimensions.depth * 0.4);
              const x = c.offsetAlongWallM;
              const w = c.dimensions.width;
              const selected = c.id === selectedId;
              return (
                <rect
                  key={c.id}
                  x={x}
                  y={yTop}
                  width={w}
                  height={c.dimensions.height}
                  className={`cabinet-layout-preview__elev-cab ${BAND_CLASS[c.band]}${
                    selected ? " is-selected" : ""
                  }`}
                  strokeWidth={0.02 + depthInset * 0.05}
                  onClick={() => onSelect(c.id)}
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
