export type AmrTab = "overview" | "components" | "sensors" | "simulation";

export type CameraPreset =
  | "iso"
  | "front"
  | "top"
  | "side"
  | "closeup"
  | "sim";

export type MissionPhase =
  | "idle"
  | "planning"
  | "moving"
  | "blocked"
  | "rerouting"
  | "arrived"
  | "unloading"
  | "done"
  | "estop";

export type SimTelemetry = {
  battery: number;
  speed: number;
  payloadKg: number;
  progress: number;
  elapsedSec: number;
  distanceM: number;
  sensorStatus: "ok" | "alert" | "offline";
  phase: MissionPhase;
  positionLabel: string;
};

export type AmrSpecId =
  | "payload"
  | "speed"
  | "battery"
  | "lidar"
  | "distance"
  | "dims";

export const AMR_SPECS: {
  id: AmrSpecId;
  value: string;
  label: string;
  partId?: string;
}[] = [
  { id: "payload", value: "۴۵ kg", label: "ظرفیت بار", partId: "Top_Tray" },
  { id: "speed", value: "۱.۲ m/s", label: "سرعت", partId: "Drive_Wheel" },
  { id: "battery", value: "۸ h", label: "زمان کاری", partId: "Battery_Pack" },
  { id: "lidar", value: "۳۶۰°", label: "اسکن LiDAR", partId: "LiDAR_" },
  { id: "distance", value: "۱۲", label: "حسگر فاصله", partId: "Distance_Sensor_" },
  { id: "dims", value: "۴۴×۶۶×۲۸", label: "ابعاد (cm)" },
];

export const CAMERA_PRESETS: Record<
  CameraPreset,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  iso: { position: [2.55, 1.45, 2.85], target: [0, 0.02, 0] },
  front: { position: [0, 0.6, 2.5], target: [0, 0.05, 0] },
  top: { position: [0.1, 3.1, 0.1], target: [0, 0, 0] },
  /** Zoomed-out top view for warehouse mission */
  sim: { position: [0.15, 7.2, 0.15], target: [0, 0, 0] },
  side: { position: [2.6, 0.55, 0.2], target: [0, 0.05, 0] },
  closeup: { position: [0.95, 0.5, 1.1], target: [0, 0.08, 0] },
};

export const DEFAULT_TELEMETRY: SimTelemetry = {
  battery: 92,
  speed: 0,
  payloadKg: 0,
  progress: 0,
  elapsedSec: 0,
  distanceM: 0,
  sensorStatus: "ok",
  phase: "idle",
  positionLabel: "Station A",
};
