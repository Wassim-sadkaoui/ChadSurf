import { useState } from "react";
import { useSeaForecast, withUnit } from "@/hooks/use-sea-forecast";
import { Button } from "@/components/ui/button";
import { StatGrid } from "./page-header";
import { ForecastChart } from "./charts";

export function SeaForecast({ spot, charts = false }: { spot: string; charts?: boolean }) {
  const { query, hours, current } = useSeaForecast(spot);
  const [week, setWeek] = useState(false);
  const points = (week ? hours : hours.slice(0, 24)).map((row) => ({
    time: week ? row.time.slice(5).replace("T", " ") : row.time.slice(11),
    wave: row.wave_height,
    swell: row.swell_wave_height,
    tide: row.sea_level_height_msl,
  }));

  return (
    <section className="my-6 space-y-4">
      <h2 className="panel-title">Sea forecast</h2>
      <p className="text-sm text-muted-foreground">
        Model forecast from{" "}
        <a className="underline" href="https://open-meteo.com/en/docs/marine-weather-api#citation">
          Open-Meteo and its model providers
        </a>
        , not a sensor reading.
        {current &&
          ` Valid ${current.time.replace("T", " ")} UTC · Retrieved ${new Date(current.fetched_at).toISOString().slice(0, 16).replace("T", " ")} UTC.`}
      </p>
      {query.isPending ? (
        <p role="status">Loading sea forecast…</p>
      ) : !hours.length ? (
        <p role="status">
          Forecast unavailable.{" "}
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </p>
      ) : (
        <>
          <StatGrid
            stats={[
              {
                label: "Wave height",
                value: withUnit(current?.wave_height, "m"),
                detail: "Significant wave height",
              },
              {
                label: "Sea temperature",
                value: withUnit(current?.sea_surface_temperature, "°C"),
                detail: "Sea surface",
              },
              {
                label: "Swell period",
                value: withUnit(current?.swell_wave_period, "s"),
                detail: "Time between swells",
              },
              {
                label: "Wind",
                value: withUnit(current?.wind_speed_10m, "km/h"),
                detail: "10 m above ground",
              },
              {
                label: "Sea level",
                value: withUnit(current?.sea_level_height_msl, "m"),
                detail: "Relative to mean sea level",
              },
              {
                label: "Air temperature",
                value: withUnit(current?.temperature_2m, "°C"),
                detail: "2 m above ground",
              },
            ]}
          />
          {charts && (
            <>
              <div className="segmented">
                <Button
                  size="sm"
                  variant="ghost"
                  data-active={!week}
                  onClick={() => setWeek(false)}
                >
                  24 hours
                </Button>
                <Button size="sm" variant="ghost" data-active={week} onClick={() => setWeek(true)}>
                  7 days
                </Button>
              </div>
              <h3>Wave and swell height (m) · UTC</h3>
              {points.some((p) => p.wave != null || p.swell != null) ? (
                <ForecastChart data={points} />
              ) : (
                <p>Wave forecast unavailable.</p>
              )}
              <h3>Sea level (m) · UTC</h3>
              {points.some((p) => p.tide != null) ? (
                <ForecastChart data={points} tide />
              ) : (
                <p>Sea level unavailable.</p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
