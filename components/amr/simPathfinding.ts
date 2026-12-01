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
      // Keep every grid cell — robot and line must share exact waypoints
      return cells.map((p) => gridToWorld(p.x, p.z));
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

export function samplePathPoints(path: Vector3[], count = 64): Vector3[] {
  if (path.length < 2) return path.map((p) => p.clone());
  const lengths = pathLengths(path);
  const total = lengths[lengths.length - 1]!;
  const pts: Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    pts.push(pointAtDistance(path, lengths, (i / count) * total));
  }
  return pts;
}

/** Grid cells that lie on a world polyline path (exclusive of start/end). */
export function pathToGridCells(path: Vector3[]): GridPos[] {
  const cells: GridPos[] = [];
  const seen = new Set<string>();
  for (const p of path) {
    const g = worldToGrid(p.x, p.z);
    const k = key(g);
    if (seen.has(k)) continue;
    seen.add(k);
    cells.push(g);
  }
  return cells;
}

/**
 * Build a clear nominal route, then place obstacles ON that route so the robot
 * walks the drawn line until it detects a crate ahead and replans.
 */
export function buildMissionScenario(): {
  nominalPath: Vector3[];
  obstacles: SimObstacle[];
} {
  const nominalPath =
    findPath(STATION_A, STATION_B, []) ?? [
      gridToWorld(STATION_A.x, STATION_A.z),
      gridToWorld(STATION_B.x, STATION_B.z),
    ];

  const cells = pathToGridCells(nominalPath);
  // Skip near start/end so robot can leave station and arrive
  const usable = cells.slice(2, Math.max(3, cells.length - 2));

  const pick = (t: number) => {
    const idx = Math.min(
      usable.length - 1,
      Math.max(0, Math.round(t * (usable.length - 1))),
    );
    return usable[idx]!;
  };

  const c1 = pick(0.22);
  const c2 = pick(0.4);
  const c3 = pick(0.58);
  const c4 = pick(0.72);
  const c5 = pick(0.86);

  const obstacles: SimObstacle[] = [
    {
      id: "crate-1",
      gx: c1.x,
      gz: c1.z,
      appearAt: 0,
      active: true,
      avoided: false,
      label: "جعبه ۱ — روی مسیر",
    },
    {
      id: "crate-2",
      gx: c2.x,
      gz: c2.z,
      appearAt: 0,
      active: true,
      avoided: false,
      label: "پالت ۲ — روی مسیر",
    },
    {
      id: "crate-3",
      gx: c3.x,
      gz: c3.z,
      appearAt: 0.28,
      active: false,
      avoided: false,
      label: "مانع ناگهانی ۳",
    },
    {
      id: "crate-4",
      gx: c4.x,
      gz: c4.z,
      appearAt: 0.5,
      active: false,
      avoided: false,
      label: "مانع ناگهانی ۴",
    },
    {
      id: "crate-5",
      gx: c5.x,
      gz: c5.z,
      appearAt: 0.7,
      active: false,
      avoided: false,
      label: "مانع پایانی ۵",
    },
  ];

  return { nominalPath, obstacles };
}

export function createDefaultObstacles(): SimObstacle[] {
  return buildMissionScenario().obstacles;
}

/** Place a new active obstacle on the live path ahead of the robot. */
export function placeObstacleOnPath(
  path: Vector3[],
  pathProgress: number,
  existing: SimObstacle[],
  ahead = 0.35,
): SimObstacle | null {
  if (path.length < 2) return null;
  const lengths = pathLengths(path);
  const total = lengths[lengths.length - 1]!;
  const dist = Math.min(total * 0.95, pathProgress * total + ahead);
  const p = pointAtDistance(path, lengths, dist);
  const g = worldToGrid(p.x, p.z);
  if (
    (g.x === STATION_A.x && g.z === STATION_A.z) ||
    (g.x === STATION_B.x && g.z === STATION_B.z)
  ) {
    return null;
  }
  if (existing.some((o) => o.gx === g.x && o.gz === g.z && o.active)) {
    return null;
  }
  return {
    id: `manual-${Date.now()}`,
    gx: g.x,
    gz: g.z,
    appearAt: 0,
    active: true,
    avoided: false,
    label: "مانع دستی روی مسیر",
  };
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
    for (let d = dist; d <= endDist; d += CELL * 0.35) {
      const p = pointAtDistance(path, lengths, d);
      // Same cell / on the polyline
      if (p.distanceTo(op) < CELL * 0.55) return obs;
    }
  }
  return null;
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
