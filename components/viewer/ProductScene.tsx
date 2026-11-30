"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Grid,
  OrbitControls,
} from "@react-three/drei";
import type { Group } from "three";
import type { Product, ProductPartInfo } from "@/lib/products";
import {
  MiniUpsModel,
  type MiniUpsHandles,
} from "@/components/mini-ups/MiniUpsModel";
import {
  AmrModel,
  type AmrHandles,
} from "@/components/amr/AmrModel";
import type { AmrPartInfo } from "@/components/amr/partInfo";
import {
  GenericProductModel,
  type GenericHandles,
} from "@/components/viewer/GenericProductModel";
import { resolvePartFromObject } from "@/components/mini-ups/partInfo";

export type ExplodeMode = "auto" | "open" | "closed";

type HoverInfo = {
  title: string;
  description: string;
};

function easeInOut(t: number) {
  return t * t * (3 - 2 * t);
}

function AnimatedRoot({
  product,
  onHoverChange,
  paused,
  explodeMode,
  highlightedPartId,
  glassMode,
}: {
  product: Product;
  onHoverChange: (info: HoverInfo | null) => void;
  paused: boolean;
  explodeMode: ExplodeMode;
  highlightedPartId: string | null;
  glassMode: boolean;
}) {
  const root = useRef<Group>(null);
  const miniRef = useRef<MiniUpsHandles>(null);
  const amrRef = useRef<AmrHandles>(null);
  const genericRef = useRef<GenericHandles>(null);
  const pauseRef = useRef(paused);
  const modeRef = useRef(explodeMode);
  const currentExplode = useRef(0);
  pauseRef.current = paused;
  modeRef.current = explodeMode;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    let target = 0;

    if (modeRef.current === "open") {
      target = 1;
    } else if (modeRef.current === "closed") {
      target = 0;
    } else {
      const cycle = product.viewer === "amr" ? 14 : 12;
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
    const smooth = currentExplode.current;

    if (product.viewer === "mini-ups") miniRef.current?.setExplode(smooth);
    else if (product.viewer === "amr") amrRef.current?.setExplode(smooth);
    else genericRef.current?.setExplode(smooth);

    if (root.current && !pauseRef.current) {
      const spin =
        product.viewer === "amr"
          ? 0.12 + (1 - smooth) * 0.08
          : 0.18;
      root.current.rotation.y = t * spin;
      if (product.viewer !== "amr") {
        root.current.position.y = Math.sin(t * 0.9) * 0.01;
      }
    }
  });

  const onMiniHover = useCallback(
    (info: ReturnType<typeof resolvePartFromObject>) => {
      onHoverChange(
        info ? { title: info.title, description: info.description } : null,
      );
    },
    [onHoverChange],
  );

  const onAmrHover = useCallback(
    (info: AmrPartInfo | null) => {
      onHoverChange(
        info ? { title: info.title, description: info.description } : null,
      );
    },
    [onHoverChange],
  );

  const onGenericHover = useCallback(
    (info: ProductPartInfo | null) => {
      onHoverChange(
        info ? { title: info.title, description: info.description } : null,
      );
    },
    [onHoverChange],
  );

  return (
    <group
      ref={root}
      position={product.viewer === "amr" ? [0, -0.18, 0] : [0, 0, 0]}
    >
      {product.viewer === "mini-ups" ? (
        <MiniUpsModel ref={miniRef} onHoverChange={onMiniHover} />
      ) : product.viewer === "amr" ? (
        <AmrModel
          ref={amrRef}
          onHoverChange={onAmrHover}
          highlightedPartId={highlightedPartId}
          glassMode={glassMode}
        />
      ) : (
        <GenericProductModel
          key={product.id}
          ref={genericRef}
          url={product.modelUrl}
          explodeTargets={product.explode ?? []}
          parts={product.parts ?? []}
          onHoverChange={onGenericHover}
        />
      )}
    </group>
  );
}

function SceneContent({
  product,
  onHoverChange,
  paused,
  explodeMode,
  highlightedPartId,
  glassMode,
}: {
  product: Product;
  onHoverChange: (info: HoverInfo | null) => void;
  paused: boolean;
  explodeMode: ExplodeMode;
  highlightedPartId: string | null;
  glassMode: boolean;
}) {
  const isAmr = product.viewer === "amr";
  const isMini = product.viewer === "mini-ups";

  return (
    <>
      <color attach="background" args={[isAmr ? "#080d14" : "#0c1118"]} />
      <fog
        attach="fog"
        args={
          isMini
            ? ["#0c1118", 0.6, 1.7]
            : isAmr
              ? ["#080d14", 6, 16]
              : ["#0c1118", 5, 20]
        }
      />

      <ambientLight intensity={isAmr ? 0.32 : 0.42} />
      <directionalLight
        position={[2.2, 3.2, 1.8]}
        intensity={isAmr ? 1.55 : 1.4}
        color={isAmr ? "#fff4e8" : "#ffffff"}
      />
      <directionalLight
        position={[-2.4, 1.4, -1.8]}
        intensity={isAmr ? 0.55 : 0.4}
        color={isAmr ? "#7eb8ff" : "#ffffff"}
      />
      <spotLight
        position={[1.2, 3.5, 2]}
        angle={0.48}
        penumbra={0.6}
        intensity={isAmr ? 1.35 : 1.05}
        color={isAmr ? "#ffc089" : "#c9e7ff"}
      />
      {isAmr ? (
        <pointLight
          position={[0, 1.2, 0]}
          intensity={0.55}
          distance={5}
          color="#f27121"
        />
      ) : null}

      <Suspense fallback={null}>
        <AnimatedRoot
          product={product}
          onHoverChange={onHoverChange}
          paused={paused}
          explodeMode={explodeMode}
          highlightedPartId={highlightedPartId}
          glassMode={glassMode}
        />
        <Environment
          preset={isAmr ? "warehouse" : "city"}
          environmentIntensity={isAmr ? 0.62 : 0.48}
        />
      </Suspense>

      {isAmr ? (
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
        position={[0, isMini ? -0.028 : isAmr ? -0.53 : -0.9, 0]}
        opacity={isAmr ? 0.55 : 0.45}
        scale={isMini ? 0.5 : isAmr ? 6 : 8}
        blur={isAmr ? 2.2 : 2.6}
        far={isMini ? 0.22 : 3}
        color={isAmr ? "#05080c" : "#000000"}
      />

      <OrbitControls
        makeDefault
        target={[0, isAmr ? -0.12 : 0, 0]}
        enablePan={false}
        minDistance={0.15}
        maxDistance={14}
        maxPolarAngle={Math.PI * 0.66}
        minPolarAngle={Math.PI * 0.12}
      />
    </>
  );
}

type ProductSceneProps = {
  product: Product;
  explodeMode?: ExplodeMode;
  highlightedPartId?: string | null;
  uiHover?: HoverInfo | null;
  glassMode?: boolean;
};

export function ProductScene({
  product,
  explodeMode = "auto",
  highlightedPartId = null,
  uiHover = null,
  glassMode = false,
}: ProductSceneProps) {
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);

  const onHoverChange = useCallback((info: HoverInfo | null) => {
    setHover(info);
  }, []);

  const activeHover = uiHover ?? hover;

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

  const camera =
    product.viewer === "mini-ups"
      ? { position: product.camera.position, fov: product.camera.fov ?? 34 }
      : product.viewer === "amr"
        ? {
            position: product.camera.position,
            fov: product.camera.fov ?? 36,
          }
        : { position: [1.55, 1.05, 1.85] as [number, number, number], fov: 38 };

  return (
    <div ref={wrapRef} className="relative h-full w-full">
      <Canvas
        key={product.id}
        camera={{ ...camera, near: 0.01, far: 80 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: false }}
      >
        <SceneContent
          product={product}
          onHoverChange={onHoverChange}
          paused={Boolean(activeHover)}
          explodeMode={explodeMode}
          highlightedPartId={highlightedPartId}
          glassMode={glassMode}
        />
      </Canvas>

      {activeHover ? (
        <div
          className="pointer-events-none absolute z-20 max-w-[240px] rounded-xl border border-white/12 bg-[#0e1520]/92 px-3.5 py-2.5 shadow-2xl shadow-black/40 backdrop-blur-md"
          style={
            uiHover
              ? {
                  left: "50%",
                  bottom: 148,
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
