"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type { MeshStandardMaterial, Object3D, Side } from "three";
import {
  Box3,
  BoxGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial as MeshStd,
  RingGeometry,
  Vector3,
} from "three";
import { resolveAmrPart, type AmrPartInfo } from "./partInfo";

export type AmrHandles = {
  setExplode: (value: number) => void;
  highlightPart: (partId: string | null) => void;
};

type Props = {
  onHoverChange: (info: AmrPartInfo | null) => void;
  highlightedPartId?: string | null;
  glassMode?: boolean;
  isolatedPartId?: string | null;
  dimOthers?: boolean;
  /** Show a cargo crate on Top_Tray (simulation payload). */
  payloadLoaded?: boolean;
};

type DimEntry = {
  mat: MeshStandardMaterial;
  opacity: number;
  transparent: boolean;
  emissiveIntensity: number;
};

const HIGHLIGHT = new Color("#ff9a4a");
const ACCENT = new Color("#f27121");
const GLASS_TINT = new Color("#9fd7ff");

const KEEP_SOLID_NAMES = [
  "Battery_Pack",
  "Main_Control_PCB",
  "ESP32",
  "Emergency_Stop",
  "Filter_Cap",
];

const KEEP_SOLID_PREFIXES = [
  "LiDAR_",
  "Distance_Sensor_",
  "Drive_Wheel",
  "Drive_Motor_",
  "Caster",
  "Tire_",
  "Rim_",
  "Hub_",
  "Lug_",
  "Lens_",
  "Window_",
  "Button_",
  "Housing_",
  "LensBarrel_",
  "SMD_",
  "Trace_",
  "Substrate_",
  "MountPad_",
  "Package_",
  "RF_Shield_",
  "Pin_",
  "JST_",
  "Can_",
  "Top_016",
  "Battery_",
  "Strap_",
  "Base_017",
  "Cap_017",
];

type ShellMat = {
  mat: MeshStandardMaterial;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  metalness: number;
  roughness: number;
  color: Color;
  envMapIntensity: number;
  side: Side;
};

type ExplodeItem = {
  object: Object3D;
  base: Vector3;
  offset: Vector3;
  delay: number;
};

/** Local-space offsets (Product is CAD Z-up → world Y-up). */
const EXPLODE_SPEC: {
  name: string;
  offset: [number, number, number];
  delay: number;
}[] = [
  { name: "Top_Tray", offset: [0, 0, 0.2], delay: 0 },
  { name: "Sensor_Brace", offset: [0, 0, 0.12], delay: 0.08 },
  { name: "LiDAR_1", offset: [0, -0.05, 0.06], delay: 0.14 },
  { name: "LiDAR_2", offset: [0, 0.05, 0.06], delay: 0.14 },
  { name: "Battery_Pack", offset: [-0.2, 0.04, 0.06], delay: 0.18 },
  { name: "Main_Control_PCB", offset: [0.22, 0.04, 0.08], delay: 0.22 },
  { name: "Emergency_Stop", offset: [0.1, -0.18, 0.1], delay: 0.26 },
  { name: "Drive_Wheel", offset: [-0.16, 0, -0.02], delay: 0.3 },
  { name: "Drive_Wheel_02", offset: [0.16, 0, -0.02], delay: 0.3 },
  { name: "Drive_Motor_0085", offset: [-0.1, 0, 0.04], delay: 0.34 },
  { name: "Drive_Motor_0101", offset: [0.1, 0, 0.04], delay: 0.34 },
  { name: "Caster", offset: [-0.08, -0.1, -0.05], delay: 0.38 },
  { name: "Caster_02", offset: [-0.08, 0.1, -0.05], delay: 0.38 },
  { name: "Caster_03", offset: [0.08, -0.1, -0.05], delay: 0.4 },
  { name: "Caster_04", offset: [0.08, 0.1, -0.05], delay: 0.4 },
  { name: "Distance_Sensor_01", offset: [0.1, 0, 0.04], delay: 0.42 },
  { name: "Distance_Sensor_02", offset: [0.08, 0.06, 0.04], delay: 0.43 },
  { name: "Distance_Sensor_03", offset: [0.05, 0.09, 0.04], delay: 0.44 },
  { name: "Distance_Sensor_04", offset: [0, 0.1, 0.04], delay: 0.42 },
  { name: "Distance_Sensor_05", offset: [-0.05, 0.09, 0.04], delay: 0.44 },
  { name: "Distance_Sensor_06", offset: [-0.08, 0.06, 0.04], delay: 0.43 },
  { name: "Distance_Sensor_07", offset: [-0.1, 0, 0.04], delay: 0.42 },
  { name: "Distance_Sensor_08", offset: [-0.08, -0.06, 0.04], delay: 0.43 },
  { name: "Distance_Sensor_09", offset: [-0.05, -0.09, 0.04], delay: 0.44 },
  { name: "Distance_Sensor_10", offset: [0, -0.1, 0.04], delay: 0.42 },
  { name: "Distance_Sensor_11", offset: [0.05, -0.09, 0.04], delay: 0.44 },
  { name: "Distance_Sensor_12", offset: [0.08, -0.06, 0.04], delay: 0.43 },
];

function easeInOut(t: number) {
  return t * t * (3 - 2 * t);
}

function staggered(value: number, delay: number) {
  const span = 1 - delay;
  if (span <= 0.001) return value >= 1 ? 1 : 0;
  const local = Math.min(1, Math.max(0, (value - delay) / span));
  return easeInOut(local);
}

function findHighlightRoot(object: Object3D, partId: string): Object3D {
  let current: Object3D | null = object;
  let fallback = object;
  while (current) {
    if (current.name === partId) return current;
    if (current.name?.startsWith(partId)) fallback = current;
    current = current.parent;
  }
  return fallback;
}

/** Top-most nodes matching exact id or prefix (e.g. LiDAR_ → LiDAR_1 + LiDAR_2). */
function collectHighlightTargets(root: Object3D, partId: string): Object3D[] {
  const hits: Object3D[] = [];
  root.traverse((obj) => {
    if (!obj.name) return;
    if (obj.name === partId || obj.name.startsWith(partId)) hits.push(obj);
  });
  return hits.filter((obj) => {
    let parent = obj.parent;
    while (parent) {
      if (hits.includes(parent)) return false;
      parent = parent.parent;
    }
    return true;
  });
}

function isSolidPartName(name: string) {
  if (KEEP_SOLID_NAMES.includes(name)) return true;
  return KEEP_SOLID_PREFIXES.some((prefix) => name.startsWith(prefix));
}

/** Outer shell / frame → glass. Internals (PCB, battery, sensors…) stay solid. */
function isShellObject(object: Object3D) {
  let current: Object3D | null = object;
  while (current) {
    if (current.name && isSolidPartName(current.name)) return false;
    current = current.parent;
  }
  current = object;
  while (current) {
    const n = current.name;
    if (
      n === "Top_Tray" ||
      n === "Chassis" ||
      n === "Sensor_Brace" ||
      n === "Product"
    ) {
      return true;
    }
    current = current.parent;
  }
  return false;
}

export const AmrModel = forwardRef<AmrHandles, Props>(function AmrModel(
  {
    onHoverChange,
    highlightedPartId = null,
    glassMode = false,
    isolatedPartId = null,
    dimOthers = false,
    payloadLoaded = false,
  },
  ref,
) {
  const { scene } = useGLTF("/models/autonomous-mobile-robot.glb?v=tray-black");
  const root = useMemo(() => scene.clone(true), [scene]);
  const wrap = useRef<Group>(null);
  const explodeItems = useRef<ExplodeItem[]>([]);
  const driveWheels = useRef<Object3D[]>([]);
  const lidarCaps = useRef<Object3D[]>([]);
  const scanRings = useRef<Mesh[]>([]);
  const sensorLenses = useRef<MeshStandardMaterial[]>([]);
  const shellMats = useRef<ShellMat[]>([]);
  const dimMats = useRef<DimEntry[]>([]);
  const glassAmount = useRef(0);
  const glassTarget = useRef(glassMode ? 1 : 0);
  const hoveredMats = useRef<
    { mat: MeshStandardMaterial; emissive: Color; intensity: number }[]
  >([]);
  const activeId = useRef<string | null>(null);
  const uiHighlightId = useRef<string | null>(null);
  const explodeValue = useRef(0);
  glassTarget.current = glassMode ? 1 : 0;

  useEffect(() => {
    shellMats.current = [];
    sensorLenses.current = [];
    root.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }

      const mat = mesh.material as MeshStandardMaterial;
      if (mat?.isMeshStandardMaterial) {
        // Slightly richer metal response for industrial look.
        if (mat.metalness > 0.2) {
          mat.metalness = Math.min(1, mat.metalness + 0.18);
          mat.roughness = Math.max(0.22, mat.roughness * 0.85);
          mat.envMapIntensity = 1.15;
        }

        if (/^Lens_/.test(mesh.name) || /^Window_/.test(mesh.name)) {
          mat.emissive = ACCENT.clone();
          mat.emissiveIntensity = 0.55;
          mat.transparent = true;
          mat.opacity = 0.85;
          sensorLenses.current.push(mat);
        }
        if (/^Button_/.test(mesh.name)) {
          mat.emissive = new Color("#ff2a2a");
          mat.emissiveIntensity = 0.65;
        }
        if (/^Tire_/.test(mesh.name)) {
          mat.roughness = 0.92;
          mat.metalness = 0.05;
        }

        if (isShellObject(mesh)) {
          shellMats.current.push({
            mat,
            opacity: mat.opacity,
            transparent: mat.transparent,
            depthWrite: mat.depthWrite,
            metalness: mat.metalness,
            roughness: mat.roughness,
            color: mat.color.clone(),
            envMapIntensity: mat.envMapIntensity,
            side: mat.side,
          });
        }
      }
    });

    const box = new Box3().setFromObject(root);
    const size = new Vector3();
    const center = new Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.55 / maxDim;
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

    const found: ExplodeItem[] = [];
    for (const spec of EXPLODE_SPEC) {
      const object = root.getObjectByName(spec.name);
      if (!object) continue;
      found.push({
        object,
        base: object.position.clone(),
        offset: new Vector3(...spec.offset),
        delay: spec.delay,
      });
    }
    explodeItems.current = found;

    driveWheels.current = ["Drive_Wheel", "Drive_Wheel_02"]
      .map((n) => root.getObjectByName(n))
      .filter(Boolean) as Object3D[];

    lidarCaps.current = [];
    for (const name of ["LiDAR_1", "LiDAR_2"]) {
      const lidar = root.getObjectByName(name);
      if (!lidar) continue;
      const cap =
        lidar.getObjectByName(name === "LiDAR_1" ? "Cap_0176" : "Cap_0179") ??
        lidar.children.find((c) => c.name.startsWith("Cap_")) ??
        lidar;
      lidarCaps.current.push(cap);
    }

    // LiDAR scan rings (local CAD Z-up → sits horizontal after Product rotation)
    const rings: Mesh[] = [];
    const ringGeo = new RingGeometry(0.12, 0.135, 64);
    for (const lidarName of ["LiDAR_1", "LiDAR_2"]) {
      const lidar = root.getObjectByName(lidarName);
      if (!lidar) continue;
      const mat = new MeshBasicMaterial({
        color: ACCENT,
        transparent: true,
        opacity: 0.35,
        side: DoubleSide,
        depthWrite: false,
      });
      const ring = new Mesh(ringGeo, mat);
      ring.position.set(0, 0, 0.04);
      lidar.add(ring);
      rings.push(ring);
    }
    scanRings.current = rings;

    return () => {
      ringGeo.dispose();
      for (const ring of rings) {
        (ring.material as MeshBasicMaterial).dispose();
        ring.parent?.remove(ring);
      }
      root.traverse((obj) => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh) return;
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      });
    };
  }, [root]);

  const clearHighlight = () => {
    for (const entry of hoveredMats.current) {
      entry.mat.emissive.copy(entry.emissive);
      entry.mat.emissiveIntensity = entry.intensity;
    }
    hoveredMats.current = [];
    activeId.current = null;
  };

  const applyHighlightTargets = (targets: Object3D[]) => {
    clearHighlight();
    for (const target of targets) {
      target.traverse((obj) => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        for (const material of materials) {
          const mat = material as MeshStandardMaterial;
          if (!mat?.isMeshStandardMaterial) continue;
          hoveredMats.current.push({
            mat,
            emissive: mat.emissive.clone(),
            intensity: mat.emissiveIntensity,
          });
          mat.emissive.copy(HIGHLIGHT);
          mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 0.3) + 0.55;
        }
      });
    }
  };

  const highlightByPartId = (partId: string | null) => {
    uiHighlightId.current = partId;
    if (!partId) {
      clearHighlight();
      return;
    }
    const targets = collectHighlightTargets(root, partId);
    if (targets.length === 0) {
      clearHighlight();
      return;
    }
    applyHighlightTargets(targets);
    activeId.current = partId;
  };

  useImperativeHandle(ref, () => ({
    setExplode(value: number) {
      explodeValue.current = value;
      for (const item of explodeItems.current) {
        const e = staggered(value, item.delay);
        item.object.position.set(
          item.base.x + item.offset.x * e,
          item.base.y + item.offset.y * e,
          item.base.z + item.offset.z * e,
        );
      }
    },
    highlightPart(partId: string | null) {
      highlightByPartId(partId);
    },
  }));

  useEffect(() => {
    highlightByPartId(highlightedPartId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync external UI hover only
  }, [highlightedPartId, root]);

  // Cargo crate on Top_Tray for simulation payload toggle
  useEffect(() => {
    const tray = root.getObjectByName("Top_Tray");
    if (!tray) return;

    let cargo = tray.getObjectByName("Sim_Payload") as Mesh | null;

    if (!payloadLoaded) {
      if (cargo) cargo.visible = false;
      return;
    }

    if (!cargo) {
      const geo = new BoxGeometry(0.14, 0.11, 0.1);
      const mat = new MeshStd({
        color: new Color("#c4922a"),
        roughness: 0.72,
        metalness: 0.08,
      });
      cargo = new Mesh(geo, mat);
      cargo.name = "Sim_Payload";
      cargo.castShadow = true;
      // Product is CAD Z-up: sit on tray top
      cargo.position.set(0, 0, 0.07);
      tray.add(cargo);
    } else {
      cargo.visible = true;
    }
  }, [payloadLoaded, root]);

  useEffect(() => {
    // restore previous dim
    for (const entry of dimMats.current) {
      entry.mat.opacity = entry.opacity;
      entry.mat.transparent = entry.transparent;
      entry.mat.emissiveIntensity = entry.emissiveIntensity;
      entry.mat.needsUpdate = true;
    }
    dimMats.current = [];

    const focusId = isolatedPartId ?? (dimOthers ? highlightedPartId : null);
    if (!focusId && !isolatedPartId) return;

    const focusTargets = focusId
      ? collectHighlightTargets(root, focusId)
      : [];
    const focusSet = new Set(focusTargets);

    root.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      let inFocus = false;
      if (focusTargets.length === 0) {
        inFocus = true;
      } else {
        let cur: Object3D | null = mesh;
        while (cur) {
          if (focusSet.has(cur)) {
            inFocus = true;
            break;
          }
          cur = cur.parent;
        }
        if (!inFocus) {
          for (const target of focusTargets) {
            if (target === mesh || mesh.parent === target) {
              inFocus = true;
              break;
            }
            let p: Object3D | null = mesh;
            while (p) {
              if (p === target) {
                inFocus = true;
                break;
              }
              p = p.parent;
            }
            if (inFocus) break;
          }
        }
      }

      if (inFocus) return;

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of materials) {
        const mat = material as MeshStandardMaterial;
        if (!mat?.isMeshStandardMaterial) continue;
        dimMats.current.push({
          mat,
          opacity: mat.opacity,
          transparent: mat.transparent,
          emissiveIntensity: mat.emissiveIntensity,
        });
        mat.transparent = true;
        mat.opacity = isolatedPartId ? 0.12 : 0.28;
        mat.emissiveIntensity = mat.emissiveIntensity * 0.25;
        mat.needsUpdate = true;
      }
    });

    return () => {
      for (const entry of dimMats.current) {
        entry.mat.opacity = entry.opacity;
        entry.mat.transparent = entry.transparent;
        entry.mat.emissiveIntensity = entry.emissiveIntensity;
        entry.mat.needsUpdate = true;
      }
      dimMats.current = [];
    };
  }, [isolatedPartId, dimOthers, highlightedPartId, root]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const open = explodeValue.current;

    glassAmount.current +=
      (glassTarget.current - glassAmount.current) * Math.min(1, delta * 3.2);
    const g = glassAmount.current;
    if (g > 0.001 || glassTarget.current > 0) {
      for (const entry of shellMats.current) {
        const { mat } = entry;
        mat.transparent = true;
        mat.depthWrite = g < 0.55;
        mat.opacity = entry.opacity * (1 - g) + 0.16 * g;
        mat.metalness = entry.metalness * (1 - g) + 0.05 * g;
        mat.roughness = entry.roughness * (1 - g) + 0.08 * g;
        mat.envMapIntensity = entry.envMapIntensity * (1 - g) + 1.8 * g;
        mat.color.copy(entry.color).lerp(GLASS_TINT, g * 0.55);
        mat.side = g > 0.2 ? DoubleSide : entry.side;
        mat.needsUpdate = true;
        if (g < 0.02) {
          mat.transparent = entry.transparent;
          mat.depthWrite = entry.depthWrite;
          mat.opacity = entry.opacity;
          mat.metalness = entry.metalness;
          mat.roughness = entry.roughness;
          mat.envMapIntensity = entry.envMapIntensity;
          mat.color.copy(entry.color);
          mat.side = entry.side;
          mat.needsUpdate = true;
        }
      }
    }

    // Drive wheels roll when assembled; slow when exploded.
    const wheelSpeed = 1.8 * (1 - open * 0.85);
    for (const wheel of driveWheels.current) {
      wheel.rotation.x = t * wheelSpeed;
    }

    for (const cap of lidarCaps.current) {
      cap.rotation.z = t * (2.6 + open * 1.4);
    }

    scanRings.current.forEach((ring, i) => {
      const phase = (t * 0.55 + i * 0.5) % 1;
      const s = 0.55 + phase * 2.4;
      ring.scale.setScalar(s);
      const mat = ring.material as MeshBasicMaterial;
      mat.opacity = (1 - phase) * (0.22 + open * 0.28 + g * 0.2);
    });

    sensorLenses.current.forEach((mat, j) => {
      mat.emissiveIntensity =
        0.35 +
        (0.45 + Math.sin(t * 3.1 - j * 0.55) * 0.35) *
          (0.7 + open * 0.35 + g * 0.35);
    });

    if (wrap.current && open < 0.15) {
      // subtle idle bob only when mostly assembled
      wrap.current.position.y = Math.sin(t * 0.85) * 0.012 * (1 - open / 0.15);
    }
  });

  return (
    <group
      ref={wrap}
      onPointerMissed={() => {
        if (uiHighlightId.current) return;
        clearHighlight();
        onHoverChange(null);
      }}
    >
      <primitive
        object={root}
        onPointerOver={(event: {
          stopPropagation: () => void;
          object: Object3D;
        }) => {
          event.stopPropagation();
          if (uiHighlightId.current) return;
          const info = resolveAmrPart(event.object);
          if (!info) return;
          document.body.style.cursor = "pointer";
          if (activeId.current !== info.id) {
            applyHighlightTargets([
              findHighlightRoot(event.object, info.id),
            ]);
            activeId.current = info.id;
          }
          onHoverChange(info);
        }}
        onPointerMove={(event: { stopPropagation: () => void }) => {
          event.stopPropagation();
        }}
        onPointerOut={() => {
          if (uiHighlightId.current) return;
          document.body.style.cursor = "auto";
          clearHighlight();
          onHoverChange(null);
        }}
      />
    </group>
  );
});

useGLTF.preload("/models/autonomous-mobile-robot.glb?v=tray-black");
