import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Heart, Waves, Wind, ArrowUpRight } from "lucide-react";
import type { SurfSpot } from "@/types/surftrack";
import { Button } from "@/components/ui/button";
import { useSurfTrack } from "@/hooks/use-surftrack";
export function SpotCard({ spot }: { spot: SurfSpot }) {
  const { favorites, toggleFavorite, account } = useSurfTrack();
  const favorite = favorites.includes(spot.id);
  return (
    <article className="spot-card">
      <div className="spot-image">
        <Link to="/spots/$spotId" params={{ spotId: spot.id }}>
          <img src={spot.image} alt={`Surf and coastline at ${spot.name}`} loading="lazy" />
        </Link>
        <span className="condition-pill">
          <span className="size-1 rounded-full bg-primary" />
          {spot.quality ? `DEMO · ${spot.quality.toUpperCase()}` : "FORECAST UNAVAILABLE"}
        </span>
        {account && (
          <Button
            className="favorite"
            variant="ghost"
            size="icon"
            aria-label={`${favorite ? "Unfavorite" : "Favorite"} ${spot.name}`}
            aria-pressed={favorite}
            onClick={() =>
              void toggleFavorite(spot.id).catch((error: Error) => toast.error(error.message))
            }
          >
            <Heart className={favorite ? "fill-primary text-primary" : "text-foreground"} />
          </Button>
        )}
      </div>
      <div className="spot-meta">
        <div>
          <Link to="/spots/$spotId" params={{ spotId: spot.id }}>
            <h3>{spot.name}</h3>
          </Link>
          <p className="spot-location">
            {spot.region}, {spot.country} <span className="mx-1">·</span> {spot.type}
          </p>
        </div>
        <Link to="/spots/$spotId" params={{ spotId: spot.id }} aria-label={`View ${spot.name}`}>
          <ArrowUpRight className="size-5 text-muted-foreground" />
        </Link>
      </div>
      {spot.quality && (
        <div className="spot-metrics">
          <span>
            <Waves />
            {spot.wave} m
          </span>
          <span>
            <Wind />
            {spot.wind} km/h
          </span>
        </div>
      )}
    </article>
  );
}
