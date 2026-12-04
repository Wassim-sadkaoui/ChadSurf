import { SeaForecast } from "@/components/surftrack/sea-forecast";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Radio } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { PageHeader, StatGrid } from "@/components/surftrack/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buoyService,
  readingLimit,
  type Buoy,
  type BuoyEvent,
  type Thresholds,
} from "@/services/buoys";

const metrics = [
  { key: "turbidity", label: "Turbidity", unit: "NTU" },
  { key: "salinity", label: "Salinity", unit: "PSU" },
  { key: "water_temp", label: "Water temperature", unit: "°C" },
  { key: "rain_mm", label: "Rainfall", unit: "mm" },
] as const;

const diagnoses: Record<string, string> = {
  normal: "Normal",
  "event:plume": "Freshwater plume",
  "event:turbidity": "Unusual turbidity",
  "event:threshold": "Threshold exceeded",
  "fault:dropout": "Sensor dropout",
  "fault:range": "Reading out of range",
  "fault:flatline": "Sensor stuck",
};

function timeLabel(timestamp: string) {
  return timestamp.slice(11, 16);
}

export function BuoysPage({
  spotId,
  onSelect,
}: {
  spotId: string | undefined;
  onSelect: (spot: string) => void;
}) {
  const catalog = useQuery({ queryKey: ["iot", "stations"], queryFn: buoyService.stations });
  const thresholds = useQuery({ queryKey: ["iot", "thresholds"], queryFn: buoyService.thresholds });
  const requested = catalog.data?.find((station) => station.spot_id === spotId);
  const buoy = requested ?? catalog.data?.[0];

  return (
    <div className="container-wide page-content">
      <PageHeader
        title="Buoy monitor"
        description="Follow simulated water readings and alerts along the coast. These readings are not official water-quality measurements."
      />
      {catalog.isPending && <p role="status">Loading buoy stations…</p>}
      {catalog.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          {catalog.error.message}
          <Button variant="outline" onClick={() => void catalog.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {catalog.isSuccess && !buoy && <p>No buoy stations are configured.</p>}
      {buoy && (
        <>
          {spotId && !requested && (
            <p className="mb-4 text-sm text-muted-foreground">
              There is no buoy at the requested spot. Showing {buoy.name} instead.
            </p>
          )}
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <label htmlFor="buoy-station" className="text-sm font-medium">
              Buoy station
            </label>
            <Select value={buoy.spot_id} onValueChange={onSelect}>
              <SelectTrigger id="buoy-station" className="w-full sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {catalog.data?.map((station) => (
                  <SelectItem key={station.spot_id} value={station.spot_id}>
                    {station.name}
                    {station.town ? ` · ${station.town}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <SeaForecast spot={buoy.spot_id} />
          <h2 className="panel-title">Buoy simulation</h2>
          <BuoyStation key={buoy.spot_id} buoy={buoy} thresholds={thresholds.data} />
        </>
      )}
    </div>
  );
}

function BuoyStation({ buoy, thresholds }: { buoy: Buoy; thresholds: Thresholds | undefined }) {
  const spot = buoy.spot_id;
  const client = useQueryClient();
  const readings = useQuery({
    queryKey: ["iot", spot, "readings"],
    queryFn: () => buoyService.readings(spot),
  });
  const alerts = useQuery({
    queryKey: ["iot", spot, "alerts"],
    queryFn: () => buoyService.alerts(spot),
  });
  const [events, setEvents] = useState<BuoyEvent["reading"][]>([]);
  const [live, setLive] = useState<BuoyEvent>();
  const [status, setStatus] = useState("Connecting");
  const [announcement, setAnnouncement] = useState("");
  const simulation = useMutation({
    mutationFn: (action: "simulate-overshoot" | "inject-fault") =>
      buoyService.simulate(spot, action),
    onSuccess: (_, action) => {
      toast.success(
        action === "inject-fault" ? "Sensor fault queued" : "Threshold breach simulated",
      );
      void client.invalidateQueries({ queryKey: ["iot", spot] });
    },
    onError: (error) => toast.error(error.message),
  });

  useEffect(() => {
    if (typeof EventSource === "undefined") {
      setStatus("Live updates unavailable");
      return;
    }
    const stream = buoyService.stream(spot);
    stream.onopen = () => {
      setStatus("Live stream");
      void client.invalidateQueries({ queryKey: ["iot", spot] });
    };
    stream.onerror = () => setStatus("Reconnecting");
    stream.onmessage = (message) => {
      let event: BuoyEvent;
      try {
        event = JSON.parse(message.data) as BuoyEvent;
      } catch {
        return;
      }
      if (event.spot_id !== spot || !event.reading) return;
      setLive(event);
      setEvents((previous) => [...previous, event.reading].slice(-readingLimit));
      if (event.alerts.length) {
        setAnnouncement(event.alerts.map((alert) => alert.message).join(" "));
        void client.invalidateQueries({ queryKey: ["iot", spot, "alerts"] });
      }
    };
    return () => stream.close();
  }, [client, spot]);

  const byId = new Map(
    [...(readings.data ?? []), ...events].map((reading) => [reading.id, reading]),
  );
  const rows = [...byId.values()].sort((a, b) => a.id - b.id).slice(-readingLimit);
  const latest = rows.at(-1);
  const anomalies = rows
    .filter((reading) => reading.label !== "normal")
    .slice(-6)
    .reverse();
  const drivers = live?.drivers ?? buoy.drivers;
  const alertOpen = live?.spot_alert_open ?? buoy.alert_open;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>{buoy.name}</CardTitle>
            <Badge variant="outline" role="status">
              <Radio />
              {status}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {drivers.source === "open-meteo"
              ? `Modelled buoy readings using Open-Meteo inputs (${drivers.mode === "replay" ? "accelerated replay" : "current weather"}).`
              : "Buoy readings and weather inputs are simulated."}
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Badge variant={alertOpen ? "destructive" : "secondary"}>
            {alertOpen ? "Simulated alert active" : "No active simulated alert"}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            disabled={simulation.isPending}
            onClick={() => simulation.mutate("simulate-overshoot")}
          >
            Simulate a threshold breach
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={simulation.isPending}
            onClick={() => simulation.mutate("inject-fault")}
          >
            Inject a sensor fault
          </Button>
          <span className="sr-only" aria-live="polite">
            {announcement}
          </span>
        </CardContent>
      </Card>

      {(readings.isError || alerts.isError) && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          Some buoy data could not be loaded.
          <Button
            variant="outline"
            size="sm"
            onClick={() => void client.invalidateQueries({ queryKey: ["iot", spot] })}
          >
            Retry
          </Button>
        </div>
      )}
      <StatGrid
        stats={metrics.map(({ key, label, unit }) => ({
          label,
          value: latest?.[key] == null ? "—" : `${latest[key].toFixed(1)} ${unit}`,
          detail: latest
            ? `${timeLabel(latest.sim_time)} UTC · Simulated reading`
            : "No reading yet",
        }))}
      />
      {latest && (
        <p className="text-sm text-muted-foreground">
          Latest diagnosis: {diagnoses[latest.label] ?? latest.label}
        </p>
      )}
      {rows.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {metrics.map(({ key, label, unit }) => {
            const limits =
              key === "turbidity" || key === "salinity" ? thresholds?.[key] : undefined;
            return (
              <Card key={key} className="min-w-0">
                <CardHeader>
                  <CardTitle>
                    {label} ({unit})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={190}>
                    <LineChart data={rows} accessibilityLayer>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                      <XAxis dataKey="sim_time" tickFormatter={timeLabel} minTickGap={28} />
                      <YAxis width={38} domain={["auto", "auto"]} />
                      <Tooltip
                        labelFormatter={(timestamp: string) =>
                          `${timestamp.slice(0, 10)} · ${timeLabel(timestamp)} UTC`
                        }
                      />
                      {limits && (
                        <>
                          <ReferenceLine
                            y={limits.warning}
                            ifOverflow="extendDomain"
                            stroke="var(--muted-foreground)"
                            strokeDasharray="5 4"
                            label="Warning"
                          />
                          <ReferenceLine
                            y={limits.critical}
                            ifOverflow="extendDomain"
                            stroke="var(--destructive)"
                            strokeDasharray="5 4"
                            label="Critical"
                          />
                        </>
                      )}
                      <Line
                        name={label}
                        unit={` ${unit}`}
                        dataKey={key}
                        stroke="var(--primary)"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Alert history</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {alerts.data?.length ? (
              <ul className="space-y-3">
                {alerts.data.map((alert) => (
                  <li key={alert.id}>
                    <Badge
                      variant={
                        alert.level === "critical" && !alert.closed_at ? "destructive" : "secondary"
                      }
                    >
                      {alert.closed_at
                        ? "Resolved"
                        : alert.level === "critical"
                          ? "Critical"
                          : "Warning"}
                    </Badge>
                    <p className="mt-1" lang="en">
                      {alert.message}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                {alerts.isPending
                  ? "Loading alerts…"
                  : alerts.isError
                    ? "Alert history unavailable."
                    : "No alerts recorded for this station."}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent anomalies</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {anomalies.length ? (
              <ul className="space-y-3">
                {anomalies.map((reading) => (
                  <li key={reading.id}>
                    <strong>{diagnoses[reading.label] ?? reading.label}</strong> ·{" "}
                    {timeLabel(reading.sim_time)} UTC
                    <p className="text-muted-foreground" lang="en">
                      {reading.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                {latest ? "No anomalies in the recent readings." : "Waiting for readings."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
