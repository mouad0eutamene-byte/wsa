/** Wall frame geometry for walls-first kitchen layout. */

import type { KitchenWall } from "./types";

export type Vec2 = { x: number; z: number };

export type WallFrame = {
  wall: KitchenWall;
  index: number;
  /** World origin of the wall start (back-left of run). */
  origin: Vec2;
  /** Direction along the wall (unit), width axis. */
  right: Vec2;
  /** Into the room (unit), depth axis. */
  forward: Vec2;
  /** Yaw of cabinets on this wall (radians). */
  yaw: number;
  /** Cumulative absolute yaw of this wall. */
  absoluteAngleRad: number;
  /** End point of the wall polyline. */
  end: Vec2;
};

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function newWallId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `wall-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultWalls(
  shape: "straight" | "L" | "U" = "straight",
): KitchenWall[] {
  if (shape === "L") {
    return [
      { id: newWallId(), lengthM: 3.2, angleDeg: 0, label: "Mur A" },
      { id: newWallId(), lengthM: 2.4, angleDeg: 90, label: "Mur B" },
    ];
  }
  if (shape === "U") {
    return [
      { id: newWallId(), lengthM: 2.4, angleDeg: 0, label: "Mur A" },
      { id: newWallId(), lengthM: 3.2, angleDeg: 90, label: "Mur B" },
      { id: newWallId(), lengthM: 2.4, angleDeg: 90, label: "Mur C" },
    ];
  }
  return [{ id: newWallId(), lengthM: 3.6, angleDeg: 0, label: "Mur A" }];
}

/** Build world frames for each wall from lengths + relative turn angles. */
export function computeWallFrames(walls: KitchenWall[]): WallFrame[] {
  const frames: WallFrame[] = [];
  let origin: Vec2 = { x: 0, z: 0 };
  let absoluteAngleRad = 0;

  walls.forEach((wall, index) => {
    absoluteAngleRad += degToRad(wall.angleDeg);
    const yaw = absoluteAngleRad;
    const right: Vec2 = {
      x: Math.cos(yaw),
      z: -Math.sin(yaw),
    };
    const forward: Vec2 = {
      x: Math.sin(yaw),
      z: Math.cos(yaw),
    };
    const end: Vec2 = {
      x: origin.x + wall.lengthM * right.x,
      z: origin.z + wall.lengthM * right.z,
    };
    frames.push({
      wall,
      index,
      origin: { ...origin },
      right,
      forward,
      yaw,
      absoluteAngleRad,
      end,
    });
    origin = end;
  });

  return frames;
}

export function getWallFrame(
  walls: KitchenWall[],
  wallId: string,
): WallFrame | undefined {
  return computeWallFrames(walls).find((f) => f.wall.id === wallId);
}

/** World center of a module from wall offset + dims. Y = elevation + height/2. */
export function poseOnWall(
  frame: WallFrame,
  offsetAlongWallM: number,
  width: number,
  depth: number,
  elevationM: number,
  height: number,
): { position: [number, number, number]; yaw: number } {
  const mid = offsetAlongWallM + width / 2;
  const x =
    frame.origin.x + mid * frame.right.x + (depth / 2) * frame.forward.x;
  const z =
    frame.origin.z + mid * frame.right.z + (depth / 2) * frame.forward.z;
  return {
    yaw: frame.yaw,
    position: [x, elevationM + height / 2, z],
  };
}
