import { SeaForecast } from "@/components/surftrack/sea-forecast";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Play, Heart, MapPin, ArrowLeft, Leaf, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/surftrack/page-header";
import { CoastalMap } from "@/components/surftrack/coastal-map";
import { SafetyNote, EmptyState } from "@/components/surftrack/states";
import { useSurfTrack } from "@/hooks/use-surftrack";
export function SpotDetailPage({ spotId }: { spotId: string }) {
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
        <Button variant="outline" asChild>
          <Link to="/buoys" search={{ spot: spot.id }}>
            <Radio />
            Buoy monitor
          </Link>
        </Button>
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
      <SeaForecast spot={spotId} charts />
      <div>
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
