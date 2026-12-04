import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";

type Hour = {
  time: string;
  wave_height: number | null;
  swell_wave_height: number | null;
  swell_wave_period: number | null;
  sea_surface_temperature: number | null;
  sea_level_height_msl: number | null;
  temperature_2m: number | null;
  wind_speed_10m: number | null;
  fetched_at: string;
};

export function useSeaForecast(spot?: string) {
  const query = useQuery({
    queryKey: ["sea-forecast", spot],
    enabled: Boolean(spot),
    queryFn: () =>
      api<{ rows: Hour[] }>(
        `iot/spots/${encodeURIComponent(spot!)}/conditions?hours_back=0&hours_ahead=168`,
      ),
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
  const hour = new Date().toISOString().slice(0, 13) + ":00";
  const hours = (query.data?.rows ?? []).filter((row) => row.time >= hour);
  return { query, hours, current: hours.find((row) => row.time === hour) };
}

export function withUnit(value: number | null | undefined, unit: string) {
  return value == null ? "Unavailable" : `${value} ${unit}`;
}
