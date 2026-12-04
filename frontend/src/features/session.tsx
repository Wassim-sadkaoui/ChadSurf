import { useSeaForecast, withUnit } from "@/hooks/use-sea-forecast";
import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Play, Pause, Square, MapPin, Leaf, Clock, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, StatGrid } from "@/components/surftrack/page-header";
import { api } from "@/services/api";
import type { SurfSession } from "@/types/surftrack";
import { useSurfTrack } from "@/hooks/use-surftrack";
import { formatTimer, formatDuration } from "@/utils/surftrack";
import { SafetyNote } from "@/components/surftrack/states";
export function SessionPage({ spotId }: { spotId: string }) {
  const { spots, active, refresh } = useSurfTrack();
  const [selected, setSelected] = useState(spotId);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState<SurfSession | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const state = finished ? "finished" : active ? (active.pausedAt ? "paused" : "running") : "ready";
  const spot =
    spots.find((item) => item.id === (finished?.spotId ?? active?.spotId ?? selected)) ?? spots[0];
  const { current } = useSeaForecast(spot?.id);
  const seconds = finished?.duration ?? elapsed;
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const end = active.pausedAt ? Date.parse(active.pausedAt) : Date.now();
      setElapsed(Math.max(0, Math.floor((end - Date.parse(active.date) - active.pausedMs) / 1000)));
    };
    tick();
    if (active.pausedAt) return;
    const id = window.setInterval(tick, 250);
    return () => clearInterval(id);
  }, [active]);
  if (!spot) return <p className="container-wide page-content">No surf spots are available.</p>;
  const update = async (action: "start" | "finish" | "cancel" | "pause" | "resume") => {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      if (action === "start") await api("sessions/start", "POST", { spotId: spot.id });
      else if (active && action === "finish")
        setFinished(await api<SurfSession>(`sessions/${active.id}/finish`, "POST"));
      else if (active && action === "cancel")
        await api(`sessions/${active.id}`, "PATCH", { status: "CANCELLED" });
      else if (active) await api(`sessions/${active.id}/${action}`, "POST");
      if (action === "cancel") setElapsed(0);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      await refresh();
      setPending(false);
    }
  };
  return (
    <div className="container-wide page-content">
      <div className="tracker">
        <PageHeader
          eyebrow="JUST YOU AND THE OCEAN"
          title={
            state === "finished"
              ? "Another session. A little more ocean."
              : "Leave the everyday on the shore."
          }
          description={
            state === "finished"
              ? "Your session has been saved to your history."
              : "Set your location, take a breath, and find your rhythm."
          }
        />
        <img className="tracker-image" src={spot.image} alt={spot.name} />
        <div className="mt-6 flex items-center justify-center gap-2 text-primary">
          <MapPin className="size-4" />
          {state === "ready" ? (
            <select
              aria-label="Session location"
              className="select-field"
              value={spot.id}
              onChange={(e) => setSelected(e.target.value)}
            >
              {spots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.region}
                </option>
              ))}
            </select>
          ) : (
            <span className="font-semibold">
              {spot.name} · {spot.region}
            </span>
          )}
        </div>
        <div className="timer" aria-live={state === "finished" ? "polite" : "off"}>
          {formatTimer(seconds)}
        </div>
        <p className="mb-7 text-xs text-muted-foreground">
          {state === "ready"
            ? "READY WHEN YOU ARE"
            : state === "running"
              ? "SESSION IN PROGRESS"
              : state === "paused"
                ? "SESSION PAUSED"
                : "SESSION COMPLETE"}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {state === "ready" && (
            <Button size="lg" disabled={pending} onClick={() => void update("start")}>
              <Play />
              Start session
            </Button>
          )}
          {active && !finished && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => void update(active.pausedAt ? "resume" : "pause")}
            >
              {active.pausedAt ? <Play /> : <Pause />}
              {active.pausedAt ? "Resume" : "Pause"}
            </Button>
          )}
          {active && !finished && (
            <Button variant="ghost" disabled={pending} onClick={() => void update("cancel")}>
              Cancel session
            </Button>
          )}
          {active && !finished && (
            <Button
              size="lg"
              variant="outline"
              disabled={pending}
              onClick={() => void update("finish")}
            >
              <Square />
              Finish session
            </Button>
          )}
          {state === "finished" && (
            <>
              <Button asChild size="lg">
                <Link
                  to="/report"
                  search={finished ? { spot: spot.id, session: finished.id } : { spot: spot.id }}
                >
                  <Leaf />
                  Add environmental report
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/history">
                  <Clock />
                  View session history
                </Link>
              </Button>
            </>
          )}
        </div>
        {state === "finished" ? (
          <StatGrid
            stats={[
              {
                label: "Session duration",
                value: formatDuration(seconds),
                detail: "Time in the water",
              },
              { label: "Location", value: spot.region, detail: spot.name },
            ]}
          />
        ) : (
          <div className="mt-10 flex justify-center gap-8 border-y border-border py-5 text-xs">
            <span className="flex items-center gap-2">
              <Waves className="size-4 text-primary" />
              Wave forecast: {withUnit(current?.wave_height, "m")}
            </span>
            <span className="flex items-center gap-2">
              <Leaf className="size-4 text-primary" />
              Leave only footprints
            </span>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-5">
            {error}
          </p>
        )}
        <p className="mt-7 mb-5 text-xs text-muted-foreground">
          The timer records elapsed time from start to finish, excluding pauses. No GPS tracking or
          automatic wave detection.
        </p>
        <SafetyNote />
      </div>
    </div>
  );
}
