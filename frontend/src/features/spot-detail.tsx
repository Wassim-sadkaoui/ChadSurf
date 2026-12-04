import { useState } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Play, Heart, MapPin, ArrowLeft, Leaf, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, StatGrid } from "@/components/surftrack/page-header";
import { ForecastChart } from "@/components/surftrack/charts";
import { CoastalMap } from "@/components/surftrack/coastal-map";
import { SafetyNote, EmptyState } from "@/components/surftrack/states";
import { demoService } from "@/services/demo-service";
import { useSurfTrack } from "@/hooks/use-surftrack";
export function SpotDetailPage({ spotId }: { spotId: string }) {
  const [period, setPeriod] = useState<"hourly" | "weekly">("hourly");
  const { favorites, toggleFavorite, spots, account, sessions } = useSurfTrack();
  const spot = spots.find((item) => item.id === spotId);
  if (!spot)
    return (
      <div className="container-wide page-content">
        <EmptyState
          title="This spot isn’t in our collection"
          message="Explore another location along the coast."
        />
        <Button asChild>
          <Link to="/explore">Explore spots</Link>
        </Button>
      </div>
    );
  const reports = sessions.filter((session) => session.spotId === spotId && session.report);
  return (
    <div className="container-wide page-content">
      <Link
        to="/explore"
        className="mb-6 inline-flex items-center gap-2 text-xs text-muted-foreground"
      >
        <ArrowLeft className="size-3" />
        Back to the coast
      </Link>
      <PageHeader
        eyebrow={`${spot.region.toUpperCase()} · ${spot.country.toUpperCase()}`}
        title={spot.name}
        description={`${spot.type} · Atlantic coast · A little saltwater, a new perspective.`}
      >
        <Button
          variant="outline"
          size="icon"
          aria-label="Favorite spot"
          disabled={!account}
          onClick={() =>
            void toggleFavorite(spot.id).catch((error: Error) => toast.error(error.message))
          }
        >
          <Heart className={favorites.includes(spot.id) ? "fill-primary text-primary" : ""} />
        </Button>
        <Button asChild>
          <Link to="/session" search={{ spot: spot.id }}>
            <Play />
            Start a session
          </Link>
        </Button>
      </PageHeader>
      <img
        src={spot.image}
        alt={`Coastal surf at ${spot.name}, illustrative photography`}
        className="spot-cover"
      />
      {spot.quality && (
        <>
          <p className="mt-4 text-sm text-muted-foreground">
            Illustrative conditions · Not a live forecast
          </p>
          <StatGrid
            stats={[
              {
                label: "Wave height",
                value: `${spot.wave} m`,
                detail: `${spot.quality} surfing conditions`,
              },
              { label: "Swell period", value: `${spot.period} s`, detail: "WNW · 285°" },
              { label: "Wind", value: `${spot.wind} km/h`, detail: "NE · Offshore" },
              { label: "Tide", value: "2.8 m", detail: "Rising · High tide at 12:10" },
            ]}
          />
        </>
      )}
      <div className="two-col">
        {spot.quality ? (
          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="panel-title mb-0">The forecast, at a glance.</h2>
              <div className="segmented">
                <Button
                  variant="ghost"
                  size="sm"
                  data-active={period === "hourly"}
                  onClick={() => setPeriod("hourly")}
                >
                  Hourly
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  data-active={period === "weekly"}
                  onClick={() => setPeriod("weekly")}
                >
                  7 days
                </Button>
              </div>
            </div>
            <div className="mt-6">
              <ForecastChart data={demoService.getForecast(period)} />
            </div>
            <p className="mt-3 flex items-center gap-5 text-[11px]">
              <span className="text-primary">— Wave height (m)</span>
              <span className="text-muted-foreground">-- Swell height (m)</span>
              <span className="ml-auto flex items-center gap-1 text-muted-foreground">
                <Wind className="size-3" />
                Simulated forecast
              </span>
            </p>
            <h2 className="panel-title mt-9">Tide rhythm</h2>
            <ForecastChart data={demoService.getForecast("hourly")} tide />
          </section>
        ) : (
          <p className="mt-5">Forecast data is unavailable for this location.</p>
        )}
        <section>
          <h2 className="panel-title flex items-center gap-2">
            <MapPin className="size-4 text-primary" />
            Find your way to the water
          </h2>
          <CoastalMap spots={[spot]} />
          <p className="mt-3 text-[11px] text-muted-foreground">
            Illustrative map. Check local access, restrictions and surf hazards.
          </p>
        </section>
      </div>
      <section className="mt-12 border-t border-border pt-9">
        <div className="section-heading">
          <div>
            <h2>Eyes on the ocean.</h2>
            <p>Your saved environmental reports from this location.</p>
          </div>
          <Button asChild variant="outline">
            <Link to="/report" search={{ spot: spotId }}>
              <Leaf />
              Add observation
            </Link>
          </Button>
        </div>
        {reports.length ? (
          <ul className="mb-6 grid gap-4 sm:grid-cols-2">
            {reports.map((report) => (
              <li key={report.id}>
                Observation saved · {new Date(report.date).toLocaleDateString()}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No observations recorded"
            message="An absence of observations is not an indication of water safety."
          />
        )}
        <SafetyNote />
      </section>
    </div>
  );
}
