import { Vector3 } from "three";

/** Grid cell size in world units (XZ plane). */
export const CELL = 0.45;

export const ORIGIN_X = -3.15;
export const ORIGIN_Z = -2.25;

export const GRID_W = 15;
export const GRID_H = 11;

export type GridPos = { x: number; z: number };

export type SimObstacle = {
  id: string;
  gx: number;
  gz: number;
  /** Mission progress 0–1 when this obstacle appears (0 = from start). */
  appearAt: number;
  active: boolean;
  avoided: boolean;
  label: string;
};

export function gridToWorld(gx: number, gz: number, y = 0.02): Vector3 {
  return new Vector3(ORIGIN_X + gx * CELL, y, ORIGIN_Z + gz * CELL);
}

export function worldToGrid(wx: number, wz: number): GridPos {
  return {
    x: Math.round((wx - ORIGIN_X) / CELL),
    z: Math.round((wz - ORIGIN_Z) / CELL),
  };
}

export function inBounds(gx: number, gz: number) {
  return gx >= 0 && gz >= 0 && gx < GRID_W && gz < GRID_H;
}

function key(p: GridPos) {
  return `${p.x},${p.z}`;
}

function heuristic(a: GridPos, b: GridPos) {
  const dx = Math.abs(a.x - b.x);
  const dz = Math.abs(a.z - b.z);
  return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
}

function neighbors(gx: number, gz: number): GridPos[] {
  return [
    { x: gx + 1, z: gz },
    { x: gx - 1, z: gz },
    { x: gx, z: gz + 1 },
    { x: gx, z: gz - 1 },
    { x: gx + 1, z: gz + 1 },
    { x: gx + 1, z: gz - 1 },
    { x: gx - 1, z: gz + 1 },
    { x: gx - 1, z: gz - 1 },
  ];
}

function isWall(gx: number, gz: number): boolean {
  if (!inBounds(gx, gz)) return true;
  if (gz <= 0 || gz >= GRID_H - 1) return true;
  if ((gx <= 0 || gx >= GRID_W - 1) && !(gz >= 4 && gz <= 6)) return true;
  // Internal shelf islands that force a winding corridor
  if (gx === 4 && gz >= 3 && gz <= 4) return true;
  if (gx === 4 && gz >= 6 && gz <= 7) return true;
  if (gx === 7 && gz >= 3 && gz <= 4) return true;
  if (gx === 7 && gz >= 6 && gz <= 7) return true;
  if (gx === 10 && gz >= 3 && gz <= 4) return true;
  if (gx === 10 && gz >= 6 && gz <= 7) return true;
  return false;
}

function obstacleBlocks(gx: number, gz: number, obstacles: SimObstacle[]) {
  return obstacles.some(
    (o) => o.active && !o.avoided && o.gx === gx && o.gz === gz,
  );
}

export const STATION_A: GridPos = { x: 2, z: 5 };
export const STATION_B: GridPos = { x: 12, z: 5 };

export function findPath(
  start: GridPos,
  goal: GridPos,
  obstacles: SimObstacle[],
): Vector3[] | null {
  const blocked = (gx: number, gz: number) => {
    if (gx === start.x && gz === start.z) return false;
    if (gx === goal.x && gz === goal.z) return false;
    if (isWall(gx, gz)) return true;
    return obstacleBlocks(gx, gz, obstacles);
  };

  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();
  const open = new Set<string>();

  const sk = key(start);
  gScore.set(sk, 0);
  fScore.set(sk, heuristic(start, goal));
  open.add(sk);

  const posOf = (k: string): GridPos => {
    const [x, z] = k.split(",").map(Number);
    return { x: x!, z: z! };
  };

  let guard = 0;
  while (open.size > 0 && guard++ < 4000) {
    let current = "";
    let bestF = Infinity;
    for (const k of open) {
      const f = fScore.get(k) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = k;
      }
    }
    const cur = posOf(current);
    if (cur.x === goal.x && cur.z === goal.z) {
      const cells: GridPos[] = [cur];
      let c = current;
      while (cameFrom.has(c)) {
        c = cameFrom.get(c)!;
        cells.push(posOf(c));
      }
      cells.reverse();
      return simplifyPath(cells.map((p) => gridToWorld(p.x, p.z)));
    }

    open.delete(current);
    for (const n of neighbors(cur.x, cur.z)) {
      if (blocked(n.x, n.z)) continue;
      const diag = n.x !== cur.x && n.z !== cur.z;
      if (diag && (blocked(cur.x, n.z) || blocked(n.x, cur.z))) continue;
      const nk = key(n);
      const tentative =
        (gScore.get(current) ?? Infinity) + (diag ? 1.414 : 1);
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, current);
        gScore.set(nk, tentative);
        fScore.set(nk, tentative + heuristic(n, goal));
        open.add(nk);
      }
    }
  }
  return null;
}

function simplifyPath(points: Vector3[]): Vector3[] {
  if (points.length <= 2) return points;
  const out: Vector3[] = [points[0]!];
  for (let i = 1; i < points.length - 1; i++) {
    const a = out[out.length - 1]!;
    const b = points[i]!;
    const c = points[i + 1]!;
    const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
    if (Math.abs(cross) > 0.001) out.push(b);
  }
  out.push(points[points.length - 1]!);
  return out;
}

export function createDefaultObstacles(): SimObstacle[] {
  return [
    {
      id: "crate-1",
      gx: 5,
      gz: 5,
      appearAt: 0,
      active: true,
      avoided: false,
      label: "جعبه ۱ — از ابتدا",
    },
    {
      id: "crate-2",
      gx: 6,
      gz: 7,
      appearAt: 0,
      active: true,
      avoided: false,
      label: "پالت ۲ — از ابتدا",
    },
    {
      id: "crate-3",
      gx: 8,
      gz: 5,
      appearAt: 0.3,
      active: false,
      avoided: false,
      label: "مانع ناگهانی ۳",
    },
    {
      id: "crate-4",
      gx: 9,
      gz: 4,
      appearAt: 0.5,
      active: false,
      avoided: false,
      label: "مانع ناگهانی ۴",
    },
    {
      id: "crate-5",
      gx: 11,
      gz: 6,
      appearAt: 0.7,
      active: false,
      avoided: false,
      label: "مانع پایانی ۵",
    },
  ];
}

function pathLengths(path: Vector3[]): number[] {
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    lengths.push(lengths[i - 1]! + path[i - 1]!.distanceTo(path[i]!));
  }
  return lengths;
}

export function getPathLength(path: Vector3[]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) d += path[i - 1]!.distanceTo(path[i]!);
  return d;
}

export function pointAtDistance(
  path: Vector3[],
  lengths: number[],
  dist: number,
): Vector3 {
  const total = lengths[lengths.length - 1]!;
  if (total <= 0) return path[0]!.clone();
  const d = Math.min(Math.max(dist, 0), total);
  for (let i = 1; i < lengths.length; i++) {
    if (d <= lengths[i]!) {
      const seg = lengths[i]! - lengths[i - 1]!;
      const t = seg < 1e-6 ? 0 : (d - lengths[i - 1]!) / seg;
      return new Vector3().lerpVectors(path[i - 1]!, path[i]!, t);
    }
  }
  return path[path.length - 1]!.clone();
}

export function detectObstacleOnPath(
  path: Vector3[],
  progress: number,
  obstacles: SimObstacle[],
  lookAhead = 1.05,
): SimObstacle | null {
  if (path.length < 2) return null;
  const lengths = pathLengths(path);
  const total = lengths[lengths.length - 1]!;
  const dist = progress * total;
  const endDist = Math.min(total, dist + lookAhead);

  for (const obs of obstacles) {
    if (!obs.active || obs.avoided) continue;
    const op = gridToWorld(obs.gx, obs.gz);
    for (let d = dist; d <= endDist; d += 0.1) {
      const p = pointAtDistance(path, lengths, d);
      if (p.distanceTo(op) < CELL * 0.75) return obs;
    }
  }
  return null;
}

export function samplePathPoints(path: Vector3[], count = 64): Vector3[] {
  if (path.length < 2) return path;
  const lengths = pathLengths(path);
  const total = lengths[lengths.length - 1]!;
  const pts: Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    pts.push(pointAtDistance(path, lengths, (i / count) * total));
  }
  return pts;
}

/** Shelf block world positions for warehouse visuals. */
export function getShelfWorldBlocks(): Vector3[] {
  const cells: GridPos[] = [];
  for (let gx = 0; gx < GRID_W; gx++) {
    for (let gz = 0; gz < GRID_H; gz++) {
      if (
        (gx === 4 && gz >= 3 && gz <= 4) ||
        (gx === 4 && gz >= 6 && gz <= 7) ||
        (gx === 7 && gz >= 3 && gz <= 4) ||
        (gx === 7 && gz >= 6 && gz <= 7) ||
        (gx === 10 && gz >= 3 && gz <= 4) ||
        (gx === 10 && gz >= 6 && gz <= 7)
      ) {
        cells.push({ x: gx, z: gz });
      }
    }
  }
  return cells.map((c) => gridToWorld(c.x, c.z, 0.45));
}
