import { api } from "./api";

export type Drivers = {
  source: "open-meteo" | "simulated";
  mode: "replay" | "live";
};

export type Buoy = {
  spot_id: string;
  name: string;
  town: string | null;
  alert_open: boolean;
  drivers: Drivers;
};

export type Reading = {
  id: number;
  sim_time: string;
  water_temp: number | null;
  salinity: number | null;
  turbidity: number | null;
  rain_mm: number | null;
  label: string;
  explanation: string;
};

export type BuoyAlert = {
  id: number;
  level: "critical" | "warning";
  message: string;
  sim_time: string;
  closed_at: string | null;
};

export type Thresholds = Record<"turbidity" | "salinity", { warning: number; critical: number }>;

export type BuoyEvent = {
  spot_id: string;
  reading: Reading;
  alerts: { message: string }[];
  spot_alert_open: boolean;
  drivers: Drivers;
};

export const readingLimit = 150;
const station = (spot: string) => `iot/buoys/${encodeURIComponent(spot)}`;

export const buoyService = {
  stations: () => api<Buoy[]>("iot/buoys"),
  thresholds: () => api<Thresholds>("iot/buoys/thresholds"),
  readings: (spot: string) => api<Reading[]>(`${station(spot)}/readings?limit=${readingLimit}`),
  alerts: (spot: string) =>
    api<BuoyAlert[]>(`iot/alerts?spot_id=${encodeURIComponent(spot)}&limit=20`),
  stream: (spot: string) => new EventSource(`/api/${station(spot)}/stream`),
  simulate: (spot: string, action: "simulate-overshoot" | "inject-fault") =>
    api(`${station(spot)}/${action}`, "POST"),
};
