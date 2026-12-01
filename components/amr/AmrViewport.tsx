"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Grid,
  OrbitControls,
} from "@react-three/drei";
import type { Group } from "three";
import { MathUtils, Vector3 } from "three";
import { AmrModel, type AmrHandles } from "./AmrModel";
import type { AmrPartInfo } from "./partInfo";
import {
  CAMERA_PRESETS,
  type AmrTab,
  type CameraPreset,
  type MissionPhase,
} from "./amrTypes";
import {
  DimensionGuides,
  LidarScanField,
  PowerDataFlow,
  SensorCoverageCones,
  SlamOccupancyGrid,
  WarehouseEnvironment,
} from "./AmrOverlays";
import {
  STATION_A,
  STATION_B,
  buildMissionScenario,
  detectObstacleOnPath,
  findPath,
  getPathLength,
  getShelfWorldBlocks,
  gridToWorld,
  placeObstacleOnPath,
  pointAtDistance,
  worldToGrid,
  type SimObstacle,
} from "./simPathfinding";

export type AmrViewportProps = {
  tab: AmrTab;
  explodeMode: "auto" | "open" | "closed";
  glassMode: boolean;
  showLidar: boolean;
  showSensors: boolean;
  showFlow: boolean;
  showSlam: boolean;
  showDimensions: boolean;
  highlightedPartId: string | null;
  isolatedPartId: string | null;
  uiHover: { title: string; description: string } | null;
  cameraPreset: CameraPreset | null;
  cameraNonce: number;
  cinematic: boolean;
  missionRunning: boolean;
  missionPhase: MissionPhase;
  missionProgress: number;
  payloadLoaded: boolean;
  obstacles: SimObstacle[];
  alertSensorIndex: number | null;
  highlightedObstacleId: string | null;
  onHoverChange: (info: AmrPartInfo | null) => void;
  onMissionTick: (delta: number, progress: number) => void;
  onArrived: () => void;
  onBlocked: (obstacleId: string) => void;
  onRerouteComplete: () => void;
  onObstaclesChange: (obstacles: SimObstacle[]) => void;
  onActivePathChange: (path: Vector3[], ghost: Vector3[] | null) => void;
};

function easeInOut(t: number) {
  return t * t * (3 - 2 * t);
}

function CameraRig({
  preset,
  cameraNonce,
  cinematic,
  tab,
  locked,
}: {
  preset: CameraPreset | null;
  cameraNonce: number;
  cinematic: boolean;
  tab: AmrTab;
  locked: boolean;
}) {
  const { camera } = useThree();
  const controls = useThree((s) => s.controls) as unknown as
    | { target: Vector3; update: () => void; enabled: boolean }
    | null
    | undefined;
  const anim = useRef<{
    fromPos: Vector3;
    toPos: Vector3;
    fromTarget: Vector3;
    toTarget: Vector3;
    t: number;
  } | null>(null);
  const cineAngle = useRef(0.65);

  useEffect(() => {
    if (!preset) return;
    const dest = CAMERA_PRESETS[preset];
    anim.current = {
      fromPos: camera.position.clone(),
      toPos: new Vector3(...dest.position),
      fromTarget: controls?.target.clone() ?? new Vector3(0, -0.12, 0),
      toTarget: new Vector3(...dest.target),
      t: 0,
    };
  }, [preset, cameraNonce, camera, controls]);

  useFrame((_, delta) => {
    if (controls) controls.enabled = !locked && !cinematic;

    if (anim.current) {
      anim.current.t = Math.min(1, anim.current.t + delta * 1.35);
      const k = easeInOut(anim.current.t);
      camera.position.lerpVectors(anim.current.fromPos, anim.current.toPos, k);
      if (controls) {
        controls.target.lerpVectors(
          anim.current.fromTarget,
          anim.current.toTarget,
          k,
        );
        controls.update();
      }
      if (anim.current.t >= 1) anim.current = null;
      return;
    }

    if (cinematic && tab === "overview") {
      cineAngle.current += delta * 0.18;
      const r = 4.05;
      const y = 1.55 + Math.sin(cineAngle.current * 0.65) * 0.12;
      camera.position.set(
        Math.sin(cineAngle.current) * r,
        y,
        Math.cos(cineAngle.current) * r,
      );
      if (controls) {
        controls.target.set(0, 0.02, 0);
        controls.update();
      }
    }
  });

  return null;
}

function MissionMover({
  enabled,
  phase,
  obstacles,
  onTick,
  onArrived,
  onBlocked,
  onRerouteComplete,
  onObstaclesChange,
  onActivePathChange,
  children,
}: {
  enabled: boolean;
  phase: MissionPhase;
  obstacles: SimObstacle[];
  onTick: (delta: number, progress: number) => void;
  onArrived: () => void;
  onBlocked: (obstacleId: string) => void;
  onRerouteComplete: () => void;
  onObstaclesChange: (obstacles: SimObstacle[]) => void;
  onActivePathChange: (path: Vector3[], ghost: Vector3[] | null) => void;
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const pathRef = useRef<Vector3[]>([]);
  const ghostRef = useRef<Vector3[] | null>(null);
  const pathProgress = useRef(0);
  const traveled = useRef(0);
  const missionBudget = useRef(8);
  const arrivedSent = useRef(false);
  const detectLock = useRef(false);
  const replanPending = useRef(false);
  const obstaclesRef = useRef(obstacles);
  obstaclesRef.current = obstacles;
  const startPos = useMemo(() => gridToWorld(STATION_A.x, STATION_A.z), []);
  // Clear corridor line — obstacles sit ON this line; robot follows it until detect
  const nominalPath = useMemo(() => buildMissionScenario().nominalPath, []);

  const publishPath = (path: Vector3[], ghost: Vector3[] | null) => {
    pathRef.current = path;
    ghostRef.current = ghost;
    onActivePathChange(path, ghost);
  };

  const planAround = (from: Vector3, obs: SimObstacle[]) => {
    const start = worldToGrid(from.x, from.z);
    const path = findPath(start, STATION_B, obs);
    if (!path || path.length < 2) return null;
    return [from.clone(), ...path.slice(1)];
  };

  useEffect(() => {
    if (!enabled || phase === "idle" || phase === "estop") {
      pathProgress.current = 0;
      traveled.current = 0;
      arrivedSent.current = false;
      detectLock.current = false;
      replanPending.current = false;
      ghostRef.current = null;
      publishPath(nominalPath, null);
      missionBudget.current = Math.max(6, getPathLength(nominalPath));
      if (group.current) {
        group.current.position.copy(startPos);
        group.current.rotation.y = Math.PI / 2;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, phase === "idle" || phase === "estop", startPos, nominalPath]);

  useEffect(() => {
    if (phase === "planning" && enabled) {
      // Walk the drawn nominal line (crates sit on it)
      publishPath(nominalPath, null);
      missionBudget.current = Math.max(6, getPathLength(nominalPath) * 1.4);
      pathProgress.current = 0;
      traveled.current = 0;
      arrivedSent.current = false;
      detectLock.current = false;
      replanPending.current = false;
      if (group.current) {
        group.current.position.copy(nominalPath[0] ?? startPos);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "planning", enabled, nominalPath]);

  useEffect(() => {
    if (phase === "rerouting" && replanPending.current && group.current) {
      const ghost = pathRef.current.map((p) => p.clone());
      const replanned = planAround(
        group.current.position.clone(),
        obstaclesRef.current,
      );
      if (replanned) {
        publishPath(replanned, ghost);
        pathProgress.current = 0;
        onRerouteComplete();
        replanPending.current = false;
        detectLock.current = false;
      } else {
        replanPending.current = false;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (!enabled) return;
    if (phase !== "moving" && phase !== "rerouting") return;
    if (detectLock.current) return;
    const hit = detectObstacleOnPath(
      pathRef.current,
      pathProgress.current,
      obstacles,
      1.15,
    );
    if (hit) {
      detectLock.current = true;
      replanPending.current = true;
      onBlocked(hit.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obstacles, enabled, phase]);

  useFrame((_, delta) => {
    if (!group.current) return;
    const path = pathRef.current;
    if (path.length < 2) return;

    const lengths = [0];
    for (let i = 1; i < path.length; i++) {
      lengths.push(lengths[i - 1]! + path[i - 1]!.distanceTo(path[i]!));
    }
    const pathLen = lengths[lengths.length - 1] || 1;

    const missionProgress = Math.min(
      0.99,
      traveled.current / missionBudget.current,
    );

    // Timed obstacles appear ON the line the robot is currently following
    let obs = obstaclesRef.current;
    let spawned = false;
    obs = obs.map((o) => {
      if (!o.active && o.appearAt > 0 && missionProgress >= o.appearAt) {
        const placed = placeObstacleOnPath(
          path,
          pathProgress.current,
          obs,
          0.95,
        );
        spawned = true;
        if (placed) {
          return {
            ...o,
            active: true,
            gx: placed.gx,
            gz: placed.gz,
            label: o.label,
          };
        }
        return { ...o, active: true };
      }
      return o;
    });
    if (spawned) {
      obstaclesRef.current = obs;
      onObstaclesChange(obs);
    }

    if (phase === "blocked" || detectLock.current) {
      onTick(delta, missionProgress);
      return;
    }

    const moving =
      enabled && (phase === "moving" || phase === "rerouting");

    if (!moving) {
      if (phase === "idle" || phase === "estop") {
        group.current.position.copy(startPos);
      }
      onTick(delta, missionProgress);
      return;
    }

    const hit = detectObstacleOnPath(
      path,
      pathProgress.current,
      obstaclesRef.current,
      1.05,
    );
    if (hit && !detectLock.current) {
      detectLock.current = true;
      replanPending.current = true;
      onBlocked(hit.id);
      onTick(delta, missionProgress);
      return;
    }

    const speed = 0.9;
    const advance = delta * speed;
    const distNow = pathProgress.current * pathLen;
    const distNext = Math.min(pathLen, distNow + advance);
    pathProgress.current = distNext / pathLen;
    traveled.current += advance;

    const pos = pointAtDistance(path, lengths, distNext);
    const look = pointAtDistance(
      path,
      lengths,
      Math.min(pathLen, distNext + 0.25),
    );
    // Exact tracking on the drawn polyline
    group.current.position.copy(pos);
    const dir = new Vector3().subVectors(look, pos);
    if (dir.lengthSq() > 0.0001) {
      const yaw = Math.atan2(dir.x, dir.z);
      group.current.rotation.y = MathUtils.lerp(
        group.current.rotation.y,
        yaw,
        Math.min(1, delta * 8),
      );
    }

    const overall = Math.min(
      0.995,
      traveled.current / (traveled.current + (pathLen - distNext) + 0.01),
    );
    onTick(delta, overall);

    if (pathProgress.current >= 0.995 && !arrivedSent.current) {
      arrivedSent.current = true;
      onArrived();
    }
  });

  return (
    <group ref={group} position={[startPos.x, startPos.y, startPos.z]}>
      {/* ~0.72 keeps footprint readable on CELL≈0.45 lane while staying warehouse-scale */}
      <group scale={0.72} position={[0, -0.02, 0]}>
        {children}
      </group>
    </group>
  );
}

function SceneInner(props: AmrViewportProps) {
  const amrRef = useRef<AmrHandles>(null);
  const spinRoot = useRef<Group>(null);
  const currentExplode = useRef(0);
  const modeRef = useRef(props.explodeMode);
  modeRef.current = props.explodeMode;

  const simActive = props.tab === "simulation";
  const sensorsTab = props.tab === "sensors";
  const componentsTab = props.tab === "components";
  const overviewTab = props.tab === "overview";

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    let target = 0;
    if (modeRef.current === "open") target = 1;
    else if (modeRef.current === "closed") target = 0;
    else if (overviewTab || componentsTab) {
      const cycle = 14;
      const phase = (t % cycle) / cycle;
      let e = 0;
      if (phase < 0.14) e = 0;
      else if (phase < 0.38) e = (phase - 0.14) / 0.24;
      else if (phase < 0.58) e = 1;
      else if (phase < 0.82) e = 1 - (phase - 0.58) / 0.24;
      else e = 0;
      target = easeInOut(e);
    }

    const speed = modeRef.current === "auto" ? 1 : 2.4;
    currentExplode.current +=
      (target - currentExplode.current) * Math.min(1, delta * speed);
    amrRef.current?.setExplode(currentExplode.current);

    if (spinRoot.current && overviewTab && props.cinematic && !props.uiHover) {
      spinRoot.current.rotation.y = t * 0.15;
    } else if (spinRoot.current && !simActive) {
      // keep slight idle only in overview non-cinematic when no hover
      if (overviewTab && !props.uiHover && modeRef.current === "auto") {
        spinRoot.current.rotation.y = t * 0.1;
      }
    }
  });

  const shelfBlocks = useMemo(() => getShelfWorldBlocks(), []);
  const [activePath, setActivePath] = useState<Vector3[]>(
    () => buildMissionScenario().nominalPath,
  );
  const [ghostPath, setGhostPath] = useState<Vector3[] | null>(null);

  const parentPathChange = props.onActivePathChange;
  const onActivePathChange = useCallback(
    (path: Vector3[], ghost: Vector3[] | null) => {
      setActivePath(path);
      setGhostPath(ghost);
      parentPathChange(path, ghost);
    },
    [parentPathChange],
  );

  const warehouseObstacles = useMemo(
    () =>
      props.obstacles.map((o) => {
        const p = gridToWorld(o.gx, o.gz, 0);
        return {
          id: o.id,
          position: [p.x, 0, p.z] as [number, number, number],
          active: o.active,
          highlighted: props.highlightedObstacleId === o.id,
        };
      }),
    [props.obstacles, props.highlightedObstacleId],
  );

  const model = (
    <AmrModel
      ref={amrRef}
      onHoverChange={props.onHoverChange}
      highlightedPartId={props.highlightedPartId}
      glassMode={props.glassMode}
      isolatedPartId={props.isolatedPartId}
      dimOthers={Boolean(props.isolatedPartId) || componentsTab}
      payloadLoaded={props.payloadLoaded}
    />
  );

  return (
    <>
      <color attach="background" args={["#080d14"]} />
      <fog attach="fog" args={["#080d14", simActive ? 8 : 6, simActive ? 22 : 16]} />

      <ambientLight intensity={0.3} />
      <directionalLight
        position={[2.4, 3.4, 1.6]}
        intensity={1.45}
        color="#fff4e8"
        castShadow={false}
      />
      <directionalLight
        position={[-2.6, 1.6, -1.6]}
        intensity={0.58}
        color="#7eb8ff"
      />
      <spotLight
        position={[1.3, 3.6, 2.1]}
        angle={0.5}
        penumbra={0.65}
        intensity={1.4}
        color="#ffc089"
      />
      <pointLight
        position={[0, 1.3, 0]}
        intensity={0.5}
        distance={5}
        color="#f27121"
      />
      {/* rim / cinematic edge light */}
      <pointLight
        position={[-1.8, 0.4, -1.5]}
        intensity={props.cinematic || overviewTab ? 0.85 : 0.35}
        distance={6}
        color="#38bdf8"
      />

      <Suspense fallback={null}>
        {simActive ? (
          <MissionMover
            enabled={props.missionRunning}
            phase={props.missionPhase}
            obstacles={props.obstacles}
            onTick={props.onMissionTick}
            onArrived={props.onArrived}
            onBlocked={props.onBlocked}
            onRerouteComplete={props.onRerouteComplete}
            onObstaclesChange={props.onObstaclesChange}
            onActivePathChange={onActivePathChange}
          >
            {model}
            <LidarScanField
              active={props.showLidar}
              intensity={props.missionPhase === "blocked" ? 1.3 : 1}
            />
            <SensorCoverageCones
              active={props.showSensors}
              alertIndex={props.alertSensorIndex}
            />
          </MissionMover>
        ) : (
          <group
            ref={spinRoot}
            position={[0, 0.02, 0]}
          >
            {model}
            <LidarScanField active={props.showLidar} intensity={1.15} />
            <SensorCoverageCones
              active={props.showSensors}
              alertIndex={props.alertSensorIndex}
            />
            <PowerDataFlow active={props.showFlow} />
            <DimensionGuides
              active={props.showDimensions && componentsTab}
            />
          </group>
        )}

        <SlamOccupancyGrid
          active={props.showSlam}
          reveal={
            props.showSlam
              ? sensorsTab
                ? 1
                : MathUtils.clamp(props.missionProgress * 1.2, 0, 1)
              : 0
          }
        />

        <WarehouseEnvironment
          active={simActive}
          pathPoints={activePath}
          ghostPathPoints={ghostPath}
          obstacles={warehouseObstacles}
          shelfBlocks={shelfBlocks}
          phase={props.missionPhase}
        />

        <Environment preset="warehouse" environmentIntensity={0.58} />
      </Suspense>

      {!simActive ? (
        <Grid
          position={[0, -0.54, 0]}
          args={[12, 12]}
          cellSize={0.35}
          cellThickness={0.6}
          cellColor="#1c2a3a"
          sectionSize={1.4}
          sectionThickness={1.1}
          sectionColor="#2a4058"
          fadeDistance={9}
          fadeStrength={1.4}
          infiniteGrid
        />
      ) : null}

      <ContactShadows
        position={[0, -0.53, 0]}
        opacity={0.55}
        scale={simActive ? 10 : 6}
        blur={2.2}
        far={3}
        color="#05080c"
      />

      <OrbitControls
        makeDefault
        target={[0, 0.05, 0]}
        enablePan={false}
        minDistance={0.55}
        maxDistance={simActive ? 16 : 8}
        maxPolarAngle={Math.PI * 0.72}
        minPolarAngle={Math.PI * 0.08}
      />

      <CameraRig
        preset={props.cameraPreset}
        cameraNonce={props.cameraNonce}
        cinematic={props.cinematic && overviewTab}
        tab={props.tab}
        locked={simActive && props.missionRunning}
      />
    </>
  );
}

export function AmrViewport(props: AmrViewportProps) {
  const [hover, setHover] = useState<AmrPartInfo | null>(null);
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);

  const parentHover = props.onHoverChange;
  const onHoverChange = useCallback(
    (info: AmrPartInfo | null) => {
      setHover(info);
      parentHover(info);
    },
    [parentHover],
  );

  const activeHover = props.uiHover ?? (hover
    ? { title: hover.title, description: hover.description }
    : null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      setCursor({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    };
    el.addEventListener("pointermove", onMove);
    return () => el.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <div ref={wrapRef} className="relative h-full w-full">
      <Canvas
        camera={{
          position: CAMERA_PRESETS.iso.position,
          fov: 38,
          near: 0.01,
          far: 80,
        }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: false }}
      >
        <SceneInner {...props} onHoverChange={onHoverChange} />
      </Canvas>

      {activeHover ? (
        <div
          className="pointer-events-none absolute z-20 max-w-[250px] rounded-xl border border-white/12 bg-[#0e1520]/92 px-3.5 py-2.5 shadow-2xl shadow-black/40 backdrop-blur-md"
          style={
            props.uiHover
              ? {
                  left: "50%",
                  bottom: 24,
                  transform: "translateX(-50%)",
                }
              : {
                  left: Math.min(
                    cursor.x + 16,
                    (wrapRef.current?.clientWidth ?? 320) - 256,
                  ),
                  top: Math.max(12, cursor.y - 56),
                }
          }
          dir="rtl"
        >
          <p className="text-[13px] font-medium text-slate-50">
            {activeHover.title}
          </p>
          <p className="mt-1 text-[11px] leading-5 text-slate-300">
            {activeHover.description}
          </p>
        </div>
      ) : null}
    </div>
  );
}
