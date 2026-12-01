"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  Mesh,
  Vector3,
} from "three";
import type { MissionPhase } from "./amrTypes";

const LIDAR_COLOR = "#38bdf8";
const DISTANCE_COLOR = "#f27121";
const POWER_COLOR = "#fbbf24";
const DATA_COLOR = "#22d3ee";
const PATH_COLOR = "#94a3b8";
const ALT_PATH_COLOR = "#2dd4bf";
const OBSTACLE_COLOR = "#ef4444";

const DISTANCE_ANGLES = [
  0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330,
].map((d) => (d * Math.PI) / 180);

type LidarScanProps = {
  active: boolean;
  intensity?: number;
};

export function LidarScanField({ active, intensity = 1 }: LidarScanProps) {
  const group = useRef<Group>(null);
  const beams = useMemo(() => {
    const count = 48;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return {
        a,
        length: 1.15 + (i % 5) * 0.08,
        phase: i * 0.17,
      };
    });
  }, []);

  const beamGroup = useRef<Group>(null);

  useFrame((state) => {
    if (!group.current) return;
    group.current.visible = active;
    if (!active || !beamGroup.current) return;
    const t = state.clock.elapsedTime;
    group.current.rotation.y = t * 1.35;
    beamGroup.current.children.forEach((child, i) => {
      const beam = beams[i];
      if (!beam) return;
      const mesh = child as Mesh;
      const mat = mesh.material as { opacity: number };
      const pulse = 0.18 + Math.sin(t * 4.2 + beam.phase) * 0.12;
      mat.opacity = pulse * intensity;
      const stretch = 0.85 + ((t * 1.8 + i * 0.07) % 1) * 0.55;
      mesh.scale.set(1, 1, stretch);
    });
  });

  return (
    <group ref={group} position={[0, 0.22, 0]} visible={active}>
      <group ref={beamGroup}>
        {beams.map((beam, i) => (
          <mesh
            key={i}
            rotation={[0, -beam.a, 0]}
            position={[
              Math.sin(beam.a) * 0.02,
              0,
              Math.cos(beam.a) * 0.02,
            ]}
          >
            <boxGeometry args={[0.008, 0.008, beam.length]} />
            <meshBasicMaterial
              color={LIDAR_COLOR}
              transparent
              opacity={0.25}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[0.95, 1.05, 64]} />
        <meshBasicMaterial
          color={LIDAR_COLOR}
          transparent
          opacity={0.18 * intensity}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

type SensorCoverageProps = {
  active: boolean;
  alertIndex?: number | null;
};

export function SensorCoverageCones({
  active,
  alertIndex = null,
}: SensorCoverageProps) {
  const group = useRef<Group>(null);

  useFrame((state) => {
    if (!group.current) return;
    group.current.visible = active;
    if (!active) return;
    const t = state.clock.elapsedTime;
    group.current.children.forEach((child, i) => {
      const mesh = child as Mesh;
      const mat = mesh.material as unknown as {
        opacity: number;
        color: Color;
      };
      const alert = alertIndex === i;
      mat.opacity =
        (alert ? 0.42 : 0.16) + Math.sin(t * 3 + i * 0.4) * (alert ? 0.12 : 0.04);
      mat.color.set(alert ? OBSTACLE_COLOR : DISTANCE_COLOR);
    });
  });

  return (
    <group ref={group} position={[0, -0.12, 0]} visible={active}>
      {DISTANCE_ANGLES.map((angle, i) => (
        <mesh
          key={i}
          position={[
            Math.sin(angle) * 0.42,
            0.02,
            Math.cos(angle) * 0.42,
          ]}
          rotation={[Math.PI / 2, 0, -angle]}
        >
          <coneGeometry args={[0.18, 0.55, 16, 1, true]} />
          <meshBasicMaterial
            color={DISTANCE_COLOR}
            transparent
            opacity={0.16}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

type FlowPulseProps = {
  active: boolean;
};

export function PowerDataFlow({ active }: FlowPulseProps) {
  const powerRef = useRef<Group>(null);
  const dataRef = useRef<Group>(null);

  const powerPath = useMemo(
    () =>
      new CatmullRomCurve3([
        new Vector3(-0.18, -0.05, 0.04),
        new Vector3(-0.08, -0.02, 0.06),
        new Vector3(0.05, -0.04, 0.02),
        new Vector3(0.16, -0.18, 0),
        new Vector3(0.22, -0.22, -0.05),
      ]),
    [],
  );

  const dataPath = useMemo(
    () =>
      new CatmullRomCurve3([
        new Vector3(0.08, 0.18, 0.05),
        new Vector3(0.12, 0.08, 0.08),
        new Vector3(0.16, 0.02, 0.04),
        new Vector3(0.1, -0.02, 0.06),
      ]),
    [],
  );

  const powerPts = useMemo(() => powerPath.getPoints(28), [powerPath]);
  const dataPts = useMemo(() => dataPath.getPoints(22), [dataPath]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (powerRef.current) {
      powerRef.current.visible = active;
      powerRef.current.children.forEach((child, i) => {
        const u = (t * 0.35 + i / powerRef.current!.children.length) % 1;
        const p = powerPath.getPointAt(u);
        child.position.copy(p);
        const mat = (child as Mesh).material as { opacity: number };
        mat.opacity = 0.25 + Math.sin(u * Math.PI) * 0.55;
      });
    }
    if (dataRef.current) {
      dataRef.current.visible = active;
      dataRef.current.children.forEach((child, i) => {
        const u = (t * 0.55 + i / dataRef.current!.children.length) % 1;
        const p = dataPath.getPointAt(u);
        child.position.copy(p);
        const mat = (child as Mesh).material as { opacity: number };
        mat.opacity = 0.2 + Math.sin(u * Math.PI) * 0.6;
      });
    }
  });

  return (
    <group visible={active}>
      <group>
        {powerPts.map((p, i) =>
          i === 0 ? null : (
            <mesh key={`pw-${i}`} position={p}>
              <sphereGeometry args={[0.008, 8, 8]} />
              <meshBasicMaterial
                color={POWER_COLOR}
                transparent
                opacity={0.15}
                depthWrite={false}
              />
            </mesh>
          ),
        )}
      </group>
      <group>
        {dataPts.map((p, i) =>
          i === 0 ? null : (
            <mesh key={`dt-${i}`} position={p}>
              <sphereGeometry args={[0.007, 8, 8]} />
              <meshBasicMaterial
                color={DATA_COLOR}
                transparent
                opacity={0.12}
                depthWrite={false}
              />
            </mesh>
          ),
        )}
      </group>
      <group ref={powerRef}>
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.018, 10, 10]} />
            <meshBasicMaterial
              color={POWER_COLOR}
              transparent
              opacity={0.7}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
      <group ref={dataRef}>
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.015, 10, 10]} />
            <meshBasicMaterial
              color={DATA_COLOR}
              transparent
              opacity={0.7}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

type SlamGridProps = {
  active: boolean;
  reveal: number;
};

export function SlamOccupancyGrid({ active, reveal }: SlamGridProps) {
  const cells = useMemo(() => {
    const list: { x: number; z: number; delay: number }[] = [];
    for (let x = -5; x <= 5; x++) {
      for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) < 1 && Math.abs(z) < 1) continue;
        const dist = Math.hypot(x, z);
        list.push({ x: x * 0.55, z: z * 0.55, delay: dist / 8 });
      }
    }
    return list;
  }, []);

  return (
    <group position={[0, -0.52, 0]} visible={active}>
      {cells.map((cell, i) => {
        const shown = reveal >= cell.delay;
        return (
          <mesh
            key={i}
            position={[cell.x, 0.01, cell.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.42, 0.42]} />
            <meshBasicMaterial
              color={shown ? "#1e3a4c" : "#0b1219"}
              transparent
              opacity={shown ? 0.55 : 0.08}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

type DimensionGuidesProps = {
  active: boolean;
};

export function DimensionGuides({ active }: DimensionGuidesProps) {
  if (!active) return null;
  return (
    <group position={[0, -0.35, 0]}>
      {/* width */}
      <mesh position={[0, 0.02, 0.55]}>
        <boxGeometry args={[0.66, 0.004, 0.004]} />
        <meshBasicMaterial color="#e2e8f0" />
      </mesh>
      {/* length */}
      <mesh position={[0.45, 0.02, 0]}>
        <boxGeometry args={[0.004, 0.004, 0.44]} />
        <meshBasicMaterial color="#e2e8f0" />
      </mesh>
      {/* height */}
      <mesh position={[-0.5, 0.2, -0.35]}>
        <boxGeometry args={[0.004, 0.4, 0.004]} />
        <meshBasicMaterial color="#94a3b8" />
      </mesh>
    </group>
  );
}

export type WarehouseObstacleView = {
  id: string;
  position: [number, number, number];
  active: boolean;
  highlighted?: boolean;
};

export type WarehouseProps = {
  active: boolean;
  pathPoints: Vector3[];
  ghostPathPoints: Vector3[] | null;
  obstacles: WarehouseObstacleView[];
  shelfBlocks: Vector3[];
  phase: MissionPhase;
};

export function WarehouseEnvironment({
  active,
  pathPoints,
  ghostPathPoints,
  obstacles,
  shelfBlocks,
  phase,
}: WarehouseProps) {
  // Exact polyline the robot walks (no curve smoothing offset)
  const pathMeshPts = useMemo(() => {
    if (pathPoints.length < 2) return pathPoints;
    const pts: Vector3[] = [];
    for (let i = 0; i < pathPoints.length - 1; i++) {
      const a = pathPoints[i]!;
      const b = pathPoints[i + 1]!;
      const steps = Math.max(2, Math.ceil(a.distanceTo(b) / 0.12));
      for (let s = 0; s < steps; s++) {
        pts.push(new Vector3().lerpVectors(a, b, s / steps));
      }
    }
    pts.push(pathPoints[pathPoints.length - 1]!.clone());
    return pts;
  }, [pathPoints]);

  const ghostPts = useMemo(() => {
    if (!ghostPathPoints || ghostPathPoints.length < 2) return [];
    const pts: Vector3[] = [];
    for (let i = 0; i < ghostPathPoints.length - 1; i++) {
      const a = ghostPathPoints[i]!;
      const b = ghostPathPoints[i + 1]!;
      const steps = Math.max(2, Math.ceil(a.distanceTo(b) / 0.16));
      for (let s = 0; s < steps; s++) {
        pts.push(new Vector3().lerpVectors(a, b, s / steps));
      }
    }
    pts.push(ghostPathPoints[ghostPathPoints.length - 1]!.clone());
    return pts;
  }, [ghostPathPoints]);

  if (!active) return null;

  const stationA = pathPoints[0] ?? new Vector3(-2.25, 0, 0);
  const stationB =
    pathPoints[pathPoints.length - 1] ?? new Vector3(2.25, 0, 0);

  return (
    <group position={[0, -0.53, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 9]} />
        <meshStandardMaterial
          color="#121a24"
          roughness={0.92}
          metalness={0.05}
        />
      </mesh>

      {[-1.8, 0, 1.8].map((z) => (
        <mesh key={z} position={[0, 0.004, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.5, 0.06]} />
          <meshBasicMaterial color="#243447" transparent opacity={0.75} />
        </mesh>
      ))}

      <group position={[stationA.x, 0, stationA.z]}>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.38, 32]} />
          <meshBasicMaterial color="#334155" transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <boxGeometry args={[0.55, 0.64, 0.12]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>
      </group>

      <group position={[stationB.x, 0, stationB.z]}>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.38, 32]} />
          <meshBasicMaterial color="#0f766e" transparent opacity={0.75} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <boxGeometry args={[0.55, 0.64, 0.12]} />
          <meshStandardMaterial color="#134e4a" roughness={0.7} />
        </mesh>
      </group>

      {shelfBlocks.map((p, i) => (
        <mesh key={`shelf-${i}`} position={[p.x, 0.4, p.z]}>
          <boxGeometry args={[0.4, 0.8, 0.4]} />
          <meshStandardMaterial color="#172033" roughness={0.85} />
        </mesh>
      ))}

      {/* ghost / previous plan — lane under the robot footprint */}
      {ghostPts.map((p, i) =>
        i === 0 ? null : (
          <mesh key={`g-${i}`} position={[p.x, 0.012, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.09, 12]} />
            <meshBasicMaterial
              color={PATH_COLOR}
              transparent
              opacity={0.18}
            />
          </mesh>
        ),
      )}

      {/* active plan — continuous lane the AMR drives on */}
      {pathMeshPts.map((p, i) =>
        i === 0 ? null : (
          <mesh key={`p-${i}`} position={[p.x, 0.014, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.11, 14]} />
            <meshBasicMaterial
              color={
                phase === "blocked"
                  ? OBSTACLE_COLOR
                  : phase === "rerouting"
                    ? ALT_PATH_COLOR
                    : ALT_PATH_COLOR
              }
              transparent
              opacity={phase === "blocked" ? 0.3 : 0.7}
            />
          </mesh>
        ),
      )}

      {obstacles.map((obs) =>
        obs.active ? (
          <group key={obs.id} position={obs.position}>
            <mesh position={[0, 0.22, 0]} castShadow>
              <boxGeometry args={[0.36, 0.44, 0.36]} />
              <meshStandardMaterial
                color={OBSTACLE_COLOR}
                emissive={OBSTACLE_COLOR}
                emissiveIntensity={obs.highlighted ? 0.7 : 0.3}
                roughness={0.55}
              />
            </mesh>
            {obs.highlighted ? (
              <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.24, 0.34, 24]} />
                <meshBasicMaterial
                  color={OBSTACLE_COLOR}
                  transparent
                  opacity={0.55}
                  side={DoubleSide}
                />
              </mesh>
            ) : null}
          </group>
        ) : null,
      )}
    </group>
  );
}
