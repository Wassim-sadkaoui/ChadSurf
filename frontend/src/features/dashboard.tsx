import { SeaForecast } from "@/components/surftrack/sea-forecast";
import { Link } from "@tanstack/react-router";
import { Play, ArrowRight, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSurfTrack } from "@/hooks/use-surftrack";
import { images } from "@/mock-data/surftrack";
import { PageHeader, StatGrid } from "@/components/surftrack/page-header";
import { SpotCard } from "@/components/surftrack/spot-card";
import { SessionList } from "@/components/surftrack/session-list";
import { SafetyNote } from "@/components/surftrack/states";
import { formatDuration } from "@/utils/surftrack";
export function DashboardPage() {
  const { profile, sessions, spots, statistics } = useSurfTrack();
  const stats = statistics ?? { total: 0, hours: 0, average: 0, reports: 0 };
  return (
    <div className="container-wide page-content">
      <PageHeader
        eyebrow="YOUR DAILY DOSE OF OCEAN"
        title={`Good morning, ${profile.name.split(" ")[0]}.`}
        description="A little saltwater is always a good idea. Here’s your coast today."
      >
        <Button asChild>
          <Link to="/session" search={{ spot: "la-graviere" }}>
            <Play />
            Start a session
          </Link>
        </Button>
      </PageHeader>
      <div className="two-col">
        <section className="forecast-banner">
          <img src={images.coast} alt="Clean ocean waves" />
          <div>
            <h2 className="text-3xl font-bold">La Gravière</h2>
            <p>Hossegor, France</p>
            <Link
              to="/spots/$spotId"
              params={{ spotId: "la-graviere" }}
              className="mt-6 inline-flex items-center gap-2 text-xs font-semibold"
            >
              See full forecast
              <ArrowRight className="size-3" />
            </Link>
          </div>
        </section>
        <SeaForecast spot="la-graviere" charts />
      </div>
      <StatGrid
        stats={[
          {
            label: "Recorded sessions",
            value: String(stats.total),
            detail: "Time well spent outdoors",
          },
          {
            label: "Time in the ocean",
            value: `${stats.hours.toFixed(1)} h`,
            detail: "Every hour makes a difference",
          },
          {
            label: "Average session",
            value: formatDuration(stats.average),
            detail: "Your own rhythm",
          },
          {
            label: "Environmental contributions",
            value: String(stats.reports),
            detail: "Observations for a healthier coast",
          },
        ]}
      />
      <section className="mt-10">
        <div className="section-heading">
          <div>
            <h2>Your next great session.</h2>
            <p>Forecasts along your favorite coastline.</p>
          </div>
          <Link to="/explore" className="flex items-center gap-2 text-sm text-primary">
            All spots
            <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="spot-grid">
          {spots.slice(0, 3).map((s) => (
            <SpotCard key={s.id} spot={s} />
          ))}
        </div>
      </section>
      <div className="two-col mt-12">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="panel-title mb-0">Fresh from the water</h2>
            <Link to="/history" className="text-xs text-primary">
              View history →
            </Link>
          </div>
          {sessions.length ? (
            <SessionList sessions={sessions.slice(0, 3)} />
          ) : (
            <p>No completed sessions yet.</p>
          )}
        </section>
        <section className="pt-2">
          <Leaf className="mb-4 size-7 text-primary" />
          <h2 className="panel-title">Your coast, your contribution.</h2>
          <p className="text-sm leading-7 text-muted-foreground">
            Noticed something on the shoreline? Your observations help build a clearer picture of
            our coastal environment.
          </p>
          <Button asChild className="mt-5" variant="outline">
            <Link to="/report">
              Add an observation
              <ArrowRight />
            </Link>
          </Button>
          <div className="mt-6">
            <SafetyNote />
          </div>
        </section>
      </div>
    </div>
  );
}
