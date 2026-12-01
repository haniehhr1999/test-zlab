"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Product } from "@/lib/products";
import { AMR_PARTS } from "./partInfo";
import { AmrViewport } from "./AmrViewport";
import {
  AMR_SPECS,
  DEFAULT_TELEMETRY,
  type AmrSpecId,
  type AmrTab,
  type CameraPreset,
  type MissionPhase,
  type SimTelemetry,
} from "./amrTypes";
import {
  createDefaultObstacles,
  placeObstacleOnPath,
  type SimObstacle,
} from "./simPathfinding";
import type { ExplodeMode } from "@/components/viewer/ProductScene";
import { Vector3 } from "three";

const TABS: { id: AmrTab; label: string; en: string }[] = [
  { id: "overview", label: "نمای کلی", en: "Overview" },
  { id: "components", label: "قطعات", en: "Components" },
  { id: "sensors", label: "سنسورها", en: "Sensors" },
  { id: "simulation", label: "شبیه‌ساز", en: "Simulation" },
];

const PHASE_LABEL: Record<MissionPhase, string> = {
  idle: "آماده",
  planning: "برنامه‌ریزی مسیر",
  moving: "در حال حرکت",
  blocked: "مانع تشخیص داده شد",
  rerouting: "مسیر جایگزین",
  arrived: "رسیدن به مقصد",
  unloading: "تخلیه بار",
  done: "مأموریت کامل",
  estop: "توقف اضطراری",
};

const PART_CHIPS = AMR_PARTS.filter((p) =>
  [
    "Top_Tray",
    "Battery_Pack",
    "Main_Control_PCB",
    "LiDAR_",
    "Distance_Sensor_",
    "Drive_Wheel",
    "Emergency_Stop",
  ].includes(p.id),
);

export function AmrExperience({ product }: { product: Product }) {
  const [tab, setTab] = useState<AmrTab>("overview");
  const [explodeMode, setExplodeMode] = useState<ExplodeMode>("auto");
  const [glassMode, setGlassMode] = useState(false);
  const [showLidar, setShowLidar] = useState(false);
  const [showSensors, setShowSensors] = useState(false);
  const [showFlow, setShowFlow] = useState(false);
  const [showSlam, setShowSlam] = useState(false);
  const [showDimensions, setShowDimensions] = useState(false);
  const [highlightedPartId, setHighlightedPartId] = useState<string | null>(
    null,
  );
  const [isolatedPartId, setIsolatedPartId] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset | null>("iso");
  const [cameraNonce, setCameraNonce] = useState(0);
  const [cinematic, setCinematic] = useState(true);

  const applyCamera = useCallback((preset: CameraPreset) => {
    setCinematic(false);
    setCameraPreset(preset);
    setCameraNonce((n) => n + 1);
  }, []);
  const [fullscreen, setFullscreen] = useState(false);
  const [activeSpec, setActiveSpec] = useState<AmrSpecId | null>(null);

  const [missionRunning, setMissionRunning] = useState(false);
  const [obstacles, setObstacles] = useState<SimObstacle[]>(() =>
    createDefaultObstacles(),
  );
  const [livePath, setLivePath] = useState<Vector3[]>([]);
  const [highlightedObstacleId, setHighlightedObstacleId] = useState<
    string | null
  >(null);
  const [rerouteCount, setRerouteCount] = useState(0);
  const [payloadLoaded, setPayloadLoaded] = useState(false);
  const [telemetry, setTelemetry] = useState<SimTelemetry>(DEFAULT_TELEMETRY);
  const [alertSensorIndex, setAlertSensorIndex] = useState<number | null>(null);

  const uiHover = useMemo(() => {
    // Sensor-layer buttons highlight parts in 3D but must not open the tooltip overlay
    if (tab === "sensors") return null;
    if (!highlightedPartId) return null;
    const part = AMR_PARTS.find((p) => p.id === highlightedPartId);
    return part
      ? { title: part.title, description: part.description }
      : null;
  }, [highlightedPartId, tab]);

  useEffect(() => {
    // Tab defaults from PDF experience model
    if (tab === "overview") {
      setExplodeMode("auto");
      setCinematic(true);
      setGlassMode(false);
      setShowLidar(false);
      setShowSensors(false);
      setShowFlow(false);
      setShowSlam(false);
      setShowDimensions(false);
      setIsolatedPartId(null);
      setMissionRunning(false);
      setTelemetry((t) => ({ ...DEFAULT_TELEMETRY, battery: t.battery }));
      setCameraPreset("iso");
      setCameraNonce((n) => n + 1);
    } else if (tab === "components") {
      setCinematic(false);
      setExplodeMode("open");
      setShowLidar(false);
      setShowSensors(false);
      setShowFlow(false);
      setShowSlam(false);
      setMissionRunning(false);
      setCameraPreset("iso");
      setCameraNonce((n) => n + 1);
    } else if (tab === "sensors") {
      setCinematic(false);
      setExplodeMode("closed");
      setShowDimensions(false);
      setMissionRunning(false);
      // Start with LiDAR only — user switches layers one-by-one
      setGlassMode(false);
      setShowLidar(true);
      setShowSensors(false);
      setShowFlow(false);
      setShowSlam(false);
      setHighlightedPartId("LiDAR_");
      setIsolatedPartId("LiDAR_");
      setCameraPreset("closeup");
      setCameraNonce((n) => n + 1);
    } else if (tab === "simulation") {
      setCinematic(false);
      setExplodeMode("closed");
      setGlassMode(false);
      setShowLidar(true);
      setShowSensors(true);
      setShowFlow(false);
      setShowSlam(true);
      setShowDimensions(false);
      setIsolatedPartId(null);
      setCameraPreset("sim");
      setCameraNonce((n) => n + 1);
      setTelemetry(DEFAULT_TELEMETRY);
      setMissionRunning(false);
      setObstacles(createDefaultObstacles());
      setHighlightedObstacleId(null);
      setRerouteCount(0);
      setAlertSensorIndex(null);
    }
  }, [tab]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const onSpecClick = (id: AmrSpecId) => {
    setActiveSpec(id);
    const spec = AMR_SPECS.find((s) => s.id === id);
    if (id === "lidar") {
      setTab("sensors");
      setShowLidar(true);
      setHighlightedPartId("LiDAR_");
      applyCamera("closeup");
    } else if (id === "distance") {
      setTab("sensors");
      setShowSensors(true);
      setHighlightedPartId("Distance_Sensor_");
    } else if (id === "battery") {
      setTab("components");
      setGlassMode(true);
      setHighlightedPartId("Battery_Pack");
      setIsolatedPartId("Battery_Pack");
      setShowFlow(true);
    } else if (id === "payload") {
      setTab("components");
      setHighlightedPartId("Top_Tray");
      setIsolatedPartId("Top_Tray");
    } else if (id === "speed") {
      setTab("components");
      setHighlightedPartId("Drive_Wheel");
      setIsolatedPartId("Drive_Wheel");
    } else if (id === "dims") {
      setTab("components");
      setShowDimensions(true);
      applyCamera("iso");
    }
    if (spec?.partId) setHighlightedPartId(spec.partId);
  };

  const startMission = () => {
    setObstacles(createDefaultObstacles());
    setHighlightedObstacleId(null);
    setRerouteCount(0);
    setTelemetry({
      ...DEFAULT_TELEMETRY,
      payloadKg: payloadLoaded ? 18 : 0,
      phase: "planning",
      sensorStatus: "ok",
    });
    setAlertSensorIndex(null);
    setMissionRunning(true);
    window.setTimeout(() => {
      setTelemetry((t) => ({ ...t, phase: "moving", speed: 0.85 }));
    }, 900);
  };

  const resetMission = () => {
    setMissionRunning(false);
    setObstacles(createDefaultObstacles());
    setHighlightedObstacleId(null);
    setRerouteCount(0);
    setAlertSensorIndex(null);
    setTelemetry(DEFAULT_TELEMETRY);
  };

  const emergencyStop = () => {
    setMissionRunning(false);
    setTelemetry((t) => ({
      ...t,
      phase: "estop",
      speed: 0,
      sensorStatus: "alert",
    }));
    setAlertSensorIndex(2);
  };

  const dropExtraObstacle = () => {
    if (livePath.length < 2) return;
    setObstacles((prev) => {
      const placed = placeObstacleOnPath(
        livePath,
        Math.min(0.85, Math.max(0.05, telemetry.progress)),
        prev,
        0.85,
      );
      if (!placed) return prev;
      return [...prev, placed];
    });
  };

  const tickAccum = useMemo(() => ({ t: 0, progress: 0 }), []);
  const onMissionTick = useCallback(
    (delta: number, progress: number) => {
      tickAccum.t += delta;
      tickAccum.progress = progress;
      if (tickAccum.t < 0.1) return;
      const step = tickAccum.t;
      tickAccum.t = 0;
      const p = tickAccum.progress;
      setTelemetry((t) => {
        if (
          t.phase === "idle" ||
          t.phase === "estop" ||
          t.phase === "done" ||
          t.phase === "blocked"
        ) {
          return t.progress === p ? t : { ...t, progress: p };
        }
        const moving = t.phase === "moving" || t.phase === "rerouting";
        return {
          ...t,
          progress: p,
          elapsedSec: moving ? t.elapsedSec + step : t.elapsedSec,
          distanceM: moving
            ? Math.min(18, t.distanceM + step * t.speed)
            : t.distanceM,
          battery: Math.max(70, t.battery - step * 0.12),
          speed: moving ? (t.phase === "rerouting" ? 0.75 : 0.95) : t.speed,
          positionLabel:
            p < 0.08 ? "Station A" : p > 0.9 ? "Station B" : "راهرو انبار",
        };
      });
    },
    [tickAccum],
  );

  const onBlocked = useCallback((obstacleId: string) => {
    setHighlightedObstacleId(obstacleId);
    setTelemetry((t) => ({
      ...t,
      phase: "blocked",
      speed: 0,
      sensorStatus: "alert",
    }));
    setAlertSensorIndex(0);
    window.setTimeout(() => {
      setTelemetry((t) => ({
        ...t,
        phase: "rerouting",
        speed: 0.75,
        sensorStatus: "ok",
      }));
      setRerouteCount((n) => n + 1);
      setAlertSensorIndex(null);
    }, 1100);
  }, []);

  const onArrived = useCallback(() => {
    setHighlightedObstacleId(null);
    setTelemetry((t) => ({
      ...t,
      phase: "arrived",
      speed: 0,
      progress: 1,
      positionLabel: "Station B",
    }));
    window.setTimeout(() => {
      setTelemetry((t) => ({ ...t, phase: "unloading" }));
    }, 600);
    window.setTimeout(() => {
      setTelemetry((t) => ({
        ...t,
        phase: "done",
        payloadKg: 0,
        progress: 1,
      }));
      setMissionRunning(false);
      setPayloadLoaded(false);
    }, 1800);
  }, []);

  const onRerouteComplete = useCallback(() => {
    window.setTimeout(() => setHighlightedObstacleId(null), 800);
  }, []);

  const onObstaclesChange = useCallback((next: SimObstacle[]) => {
    setObstacles(next);
  }, []);

  const onActivePathChange = useCallback(
    (path: Vector3[], _ghost: Vector3[] | null) => {
      setLivePath(path.map((p) => p.clone()));
    },
    [],
  );

  const shellClass = fullscreen
    ? "fixed inset-0 z-50 flex flex-col bg-[#070b12]"
    : "flex h-dvh w-full flex-col overflow-hidden bg-[#070b12]";

  return (
    <div className={shellClass}>
      <header className="relative z-20 shrink-0 border-b border-white/10 bg-[#070b12]/95 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3" dir="rtl">
            {!fullscreen ? (
              <Link
                href="/"
                className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/10 bg-black/35 px-3 py-1.5 text-sm text-slate-200 transition hover:border-white/25"
              >
                → بازگشت
              </Link>
            ) : null}
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.28em] text-[#f27121]">
                ZLAB / AMR · Interactive Experience
              </p>
              <h1 className="truncate text-base font-semibold text-white sm:text-lg">
                {product.titleFa}
              </h1>
            </div>
          </div>

          <nav
            className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-black/30 p-1"
            dir="rtl"
          >
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs transition sm:text-sm ${
                    active
                      ? "bg-[#f27121] text-white shadow-md shadow-[#f27121]/25"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span className="font-medium">{item.label}</span>
                  <span className="mr-1.5 hidden text-[10px] opacity-60 sm:inline">
                    {item.en}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="relative mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col lg:flex-row">
        <div className="relative min-h-0 flex-1">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[1] opacity-60"
            style={{
              background:
                "radial-gradient(ellipse 65% 50% at 50% 45%, rgba(242,113,33,0.12), transparent 60%), radial-gradient(ellipse 45% 40% at 78% 18%, rgba(56,189,248,0.1), transparent 55%)",
            }}
          />

          <AmrViewport
            tab={tab}
            explodeMode={explodeMode}
            glassMode={glassMode}
            showLidar={showLidar}
            showSensors={showSensors}
            showFlow={showFlow}
            showSlam={showSlam}
            showDimensions={showDimensions}
            highlightedPartId={highlightedPartId}
            isolatedPartId={isolatedPartId}
            uiHover={uiHover}
            cameraPreset={cameraPreset}
            cameraNonce={cameraNonce}
            cinematic={cinematic}
            missionRunning={missionRunning}
            missionPhase={telemetry.phase}
            missionProgress={telemetry.progress}
            payloadLoaded={payloadLoaded}
            obstacles={obstacles}
            alertSensorIndex={alertSensorIndex}
            highlightedObstacleId={highlightedObstacleId}
            onHoverChange={() => {}}
            onMissionTick={onMissionTick}
            onArrived={onArrived}
            onBlocked={onBlocked}
            onRerouteComplete={onRerouteComplete}
            onObstaclesChange={onObstaclesChange}
            onActivePathChange={onActivePathChange}
          />

          {/* Specs strip */}
          <div
            className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3"
            dir="rtl"
          >
            <div className="pointer-events-auto flex max-w-full gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0a1018]/80 p-1.5 backdrop-blur-md">
              {AMR_SPECS.map((spec) => {
                const active = activeSpec === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => onSpecClick(spec.id)}
                    className={`min-w-[4.5rem] shrink-0 rounded-xl px-2.5 py-1.5 text-center transition ${
                      active
                        ? "bg-[#f27121]/25 ring-1 ring-[#f27121]/60"
                        : "hover:bg-white/5"
                    }`}
                  >
                    <p className="text-sm font-semibold tabular-nums text-white">
                      {spec.value}
                    </p>
                    <p className="text-[10px] text-slate-400">{spec.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom controls by tab */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#070b12] via-[#070b12]/75 to-transparent px-4 pb-4 pt-14">
            <div className="pointer-events-auto mx-auto flex max-w-4xl flex-col items-center gap-2.5">
              {tab === "overview" ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCinematic((v) => !v)}
                    className={`rounded-full border px-3.5 py-2 text-sm backdrop-blur-md transition ${
                      cinematic
                        ? "border-[#f27121]/55 bg-[#f27121]/20 text-[#ffd0ae]"
                        : "border-white/12 bg-black/35 text-slate-300"
                    }`}
                  >
                    نمایش سینمایی
                  </button>
                  {(
                    [
                      ["iso", "ایزومتریک"],
                      ["front", "جلو"],
                      ["top", "بالا"],
                      ["side", "کنار"],
                      ["closeup", "کلوزآپ"],
                    ] as [CameraPreset, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => applyCamera(id)}
                      className="rounded-full border border-white/12 bg-black/35 px-3 py-2 text-xs text-slate-300 backdrop-blur-md transition hover:border-white/25"
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFullscreen((v) => !v)}
                    className="rounded-full border border-white/12 bg-black/35 px-3 py-2 text-xs text-slate-300 backdrop-blur-md"
                  >
                    {fullscreen ? "خروج تمام‌صفحه" : "تمام‌صفحه"}
                  </button>
                </div>
              ) : null}

              {tab === "components" ? (
                <>
                  <div
                    className="flex max-w-3xl flex-wrap justify-center gap-2"
                    dir="rtl"
                  >
                    {PART_CHIPS.map((part) => {
                      const active =
                        highlightedPartId === part.id ||
                        isolatedPartId === part.id;
                      return (
                        <button
                          key={part.id}
                          type="button"
                          onMouseEnter={() => setHighlightedPartId(part.id)}
                          onMouseLeave={() =>
                            setHighlightedPartId(isolatedPartId)
                          }
                          onClick={() =>
                            setIsolatedPartId((prev) =>
                              prev === part.id ? null : part.id,
                            )
                          }
                          className={`rounded-full border px-3 py-1.5 text-[11px] backdrop-blur-sm transition ${
                            active
                              ? "border-[#f27121] bg-[#f27121]/35 text-white"
                              : "border-[#f27121]/35 bg-[#f27121]/10 text-[#ffb07a] hover:bg-[#f27121]/25"
                          }`}
                        >
                          {part.title}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExplodeMode((m) =>
                          m === "open" ? "closed" : "open",
                        )
                      }
                      className={`rounded-full border px-3.5 py-2 text-sm backdrop-blur-md ${
                        explodeMode === "open"
                          ? "border-[#f27121]/60 bg-[#f27121] text-white"
                          : "border-white/12 bg-black/35 text-slate-200"
                      }`}
                    >
                      {explodeMode === "open"
                        ? "مونتاژ قطعات"
                        : "جداسازی قطعات"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExplodeMode("auto")}
                      className={`rounded-full border px-3.5 py-2 text-sm backdrop-blur-md ${
                        explodeMode === "auto"
                          ? "border-sky-400/40 bg-sky-400/15 text-sky-100"
                          : "border-white/12 bg-black/35 text-slate-300"
                      }`}
                    >
                      انیمیشن خودکار
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlassMode((v) => !v)}
                      className={`rounded-full border px-3.5 py-2 text-sm backdrop-blur-md ${
                        glassMode
                          ? "border-cyan-300/50 bg-cyan-400/20 text-cyan-50"
                          : "border-white/12 bg-black/35 text-slate-300"
                      }`}
                    >
                      نمای شیشه‌ای
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDimensions((v) => !v)}
                      className={`rounded-full border px-3.5 py-2 text-sm backdrop-blur-md ${
                        showDimensions
                          ? "border-slate-200/40 bg-white/15 text-white"
                          : "border-white/12 bg-black/35 text-slate-300"
                      }`}
                    >
                      ابعاد
                    </button>
                  </div>
                </>
              ) : null}

              {tab === "sensors" ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {(
                      [
                        {
                          id: "lidar",
                          on: showLidar,
                          label: "اسکن LiDAR",
                          hint: "پرتوهای اسکن ۳۶۰° روی دو واحد LiDAR",
                        },
                        {
                          id: "distance",
                          on: showSensors,
                          label: "پوشش حسگر",
                          hint: "۱۲ مخروط پوشش سنسور فاصله اطراف بدنه",
                        },
                        {
                          id: "flow",
                          on: showFlow,
                          label: "جریان برق/داده",
                          hint: "پالس انرژی از باتری و داده به برد کنترل",
                        },
                        {
                          id: "slam",
                          on: showSlam,
                          label: "نقشه SLAM",
                          hint: "شبکه اشغال محیط کشف‌شده",
                        },
                        {
                          id: "glass",
                          on: glassMode && !showLidar && !showSensors && !showFlow && !showSlam,
                          label: "بدنه شیشه‌ای",
                          hint: "نمای شفاف شاسی برای دیدن اجزای داخلی",
                        },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          // Exclusive focus: only one layer at a time
                          setShowLidar(item.id === "lidar");
                          setShowSensors(item.id === "distance");
                          setShowFlow(item.id === "flow");
                          setShowSlam(item.id === "slam");
                          setGlassMode(
                            item.id === "glass" ||
                              item.id === "flow" ||
                              item.id === "lidar",
                          );
                          if (item.id === "lidar") {
                            setHighlightedPartId("LiDAR_");
                            setIsolatedPartId("LiDAR_");
                            applyCamera("closeup");
                          } else if (item.id === "distance") {
                            setHighlightedPartId("Distance_Sensor_");
                            setIsolatedPartId(null);
                            applyCamera("top");
                          } else if (item.id === "flow") {
                            setHighlightedPartId("Battery_Pack");
                            setIsolatedPartId(null);
                            applyCamera("iso");
                          } else if (item.id === "slam") {
                            setHighlightedPartId(null);
                            setIsolatedPartId(null);
                            applyCamera("top");
                          } else {
                            setHighlightedPartId("Main_Control_PCB");
                            setIsolatedPartId(null);
                            applyCamera("iso");
                          }
                        }}
                        className={`rounded-full border px-3.5 py-2 text-sm backdrop-blur-md transition ${
                          item.on
                            ? "border-cyan-300/60 bg-cyan-400/25 text-cyan-50 shadow-md shadow-cyan-500/20"
                            : "border-white/12 bg-black/35 text-slate-300 hover:border-cyan-300/30"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <p className="max-w-xl text-center text-[11px] text-slate-400">
                    {showLidar
                      ? "پرتوهای اسکن ۳۶۰° روی دو واحد LiDAR"
                      : showSensors
                        ? "۱۲ مخروط پوشش سنسور فاصله اطراف بدنه"
                        : showFlow
                          ? "پالس انرژی از باتری و داده به برد کنترل"
                          : showSlam
                            ? "شبکه اشغال محیط کشف‌شده"
                            : glassMode
                              ? "نمای شفاف شاسی برای دیدن اجزای داخلی"
                              : "یک لایه را انتخاب کنید"}
                  </p>
                </div>
              ) : null}

              {tab === "simulation" ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPayloadLoaded((v) => {
                        const next = !v;
                        setTelemetry((t) => ({
                          ...t,
                          payloadKg: next ? 18 : 0,
                        }));
                        return next;
                      });
                    }}
                    disabled={missionRunning}
                    className={`rounded-full border px-3.5 py-2 text-sm backdrop-blur-md disabled:opacity-40 ${
                      payloadLoaded
                        ? "border-amber-300/55 bg-amber-400/20 text-amber-50 shadow-md shadow-amber-500/15"
                        : "border-white/12 bg-black/35 text-slate-300 hover:border-amber-300/35"
                    }`}
                  >
                    {payloadLoaded ? "بار روی سینی ✓" : "بارگیری محموله"}
                  </button>
                  <button
                    type="button"
                    onClick={startMission}
                    disabled={
                      missionRunning ||
                      telemetry.phase === "done" ||
                      telemetry.phase === "estop"
                    }
                    className="rounded-full border border-[#f27121]/55 bg-[#f27121] px-4 py-2 text-sm font-medium text-white shadow-lg shadow-[#f27121]/20 disabled:opacity-40"
                  >
                    شروع مأموریت → Station B
                  </button>
                  <button
                    type="button"
                    onClick={dropExtraObstacle}
                    className="rounded-full border border-red-400/50 bg-red-500/15 px-3.5 py-2 text-sm text-red-100 backdrop-blur-md"
                  >
                    انداختن مانع در مسیر
                  </button>
                  <button
                    type="button"
                    onClick={emergencyStop}
                    className="rounded-full border border-red-500/70 bg-red-600 px-3.5 py-2 text-sm font-semibold text-white"
                  >
                    E-STOP
                  </button>
                  <button
                    type="button"
                    onClick={resetMission}
                    className="rounded-full border border-white/12 bg-black/35 px-3.5 py-2 text-sm text-slate-300 backdrop-blur-md"
                  >
                    بازنشانی
                  </button>
                </div>
              ) : null}

              <p className="text-center text-[11px] text-slate-400">
                {tab === "overview"
                  ? "معرفی سینمایی · انتخاب نمای دوربین · مشخصات برای فعال‌سازی نمایش مرتبط"
                  : tab === "components"
                    ? "کلیک روی قطعه برای ایزوله · هاور برای هایلایت · شیشه‌ای و ابعاد"
                    : tab === "sensors"
                      ? "هر دکمه فقط یک لایه را نشان می‌دهد — دونه‌دونه بررسی کنید"
                      : "مسیر پیچ‌درپیچ A* · ۲ مانع از ابتدا + ۳ مانع ناگهانی · تشخیص و تغییر مسیر · شبیه‌سازی‌شده"}
              </p>
            </div>
          </div>
        </div>

        {/* Monitoring dashboard */}
        <aside
          className="z-10 flex max-h-[34vh] w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-white/10 bg-[#0a1018]/95 p-4 lg:max-h-none lg:w-[280px] lg:border-r lg:border-t-0"
          dir="rtl"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              داشبورد مانیتورینگ
            </h2>
            <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-200">
              شبیه‌سازی‌شده
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <DashCard
              label="باتری"
              value={`${telemetry.battery.toFixed(0)}%`}
              accent="#fbbf24"
            />
            <DashCard
              label="سرعت"
              value={`${telemetry.speed.toFixed(2)} m/s`}
              accent="#38bdf8"
            />
            <DashCard
              label="بار"
              value={`${telemetry.payloadKg} kg`}
              accent="#f27121"
            />
            <DashCard
              label="مسافت"
              value={`${telemetry.distanceM.toFixed(1)} m`}
              accent="#94a3b8"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-3">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>وضعیت مأموریت</span>
              <span
                className={
                  telemetry.phase === "estop" || telemetry.phase === "blocked"
                    ? "text-red-300"
                    : telemetry.phase === "done"
                      ? "text-teal-300"
                      : "text-slate-200"
                }
              >
                {PHASE_LABEL[telemetry.phase]}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#f27121] to-[#38bdf8] transition-[width] duration-300"
                style={{
                  width: `${Math.round(telemetry.progress * 100)}%`,
                }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-slate-500">
              <span>{Math.round(telemetry.progress * 100)}٪</span>
              <span>{telemetry.elapsedSec.toFixed(1)} s</span>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-6 text-slate-300">
            <p>
              موقعیت:{" "}
              <span className="text-white">{telemetry.positionLabel}</span>
            </p>
            <p>
              حسگرها:{" "}
              <span
                className={
                  telemetry.sensorStatus === "ok"
                    ? "text-teal-300"
                    : "text-red-300"
                }
              >
                {telemetry.sensorStatus === "ok" ? "عادی" : "هشدار مانع"}
              </span>
            </p>
            <p>
              موانع فعال:{" "}
              <span className="text-red-200">
                {obstacles.filter((o) => o.active).length}/{obstacles.length}
              </span>
            </p>
            <p>
              تغییر مسیر:{" "}
              <span className="text-teal-300">{rerouteCount}×</span>
            </p>
            <p>
              LiDAR:{" "}
              <span className="text-sky-300">
                {showLidar ? "فعال · ۳۶۰°" : "خاموش"}
              </span>
            </p>
          </div>

          {tab === "simulation" ? (
            <div className="rounded-xl border border-white/10 bg-black/25 p-3">
              <p className="mb-2 text-[11px] text-slate-400">وضعیت موانع</p>
              <ul className="space-y-1.5 text-[11px] leading-5 text-slate-300">
                {obstacles.map((o) => (
                  <li
                    key={o.id}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 ${
                      highlightedObstacleId === o.id
                        ? "bg-red-500/20 text-red-100"
                        : "bg-white/5"
                    }`}
                  >
                    <span>{o.label}</span>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {!o.active
                        ? `در ${Math.round(o.appearAt * 100)}٪`
                        : highlightedObstacleId === o.id
                          ? "تشخیص‌شده"
                          : "فعال"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-auto rounded-xl border border-dashed border-white/10 p-3 text-[11px] leading-5 text-slate-500">
            این دمو برای نمایش مفهومی مسیریابی و واکنش به مانع است و تست ایمنی
            واقعی محسوب نمی‌شود.
          </div>
        </aside>
      </div>
    </div>
  );
}

function DashCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5">
      <p className="text-[10px] text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums" style={{ color: accent }}>
        {value}
      </p>
    </div>
  );
}
