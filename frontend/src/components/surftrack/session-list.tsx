import { Link } from "@tanstack/react-router";
import { Leaf, Clock, ArrowUpRight } from "lucide-react";
import type { SurfSession } from "@/types/surftrack";
import { useSurfTrack } from "@/hooks/use-surftrack";
import { dateLabel, formatDuration } from "@/utils/surftrack";
export function SessionList({ sessions }: { sessions: SurfSession[] }) {
  const { spots } = useSurfTrack();
  return (
    <div>
      {sessions.map((s) => {
        const spot = spots.find((spot) => spot.id === s.spotId);
        if (!spot) return null;
        return (
          <article key={s.id} className="session-row">
            <img src={spot.image} alt={spot.name} />
            <div>
              <Link
                to="/spots/$spotId"
                params={{ spotId: spot.id }}
                className="font-semibold text-sm"
              >
                {spot.name}
              </Link>
              <p className="mt-1 text-xs text-muted-foreground">
                {dateLabel(s.date)} · {spot.region}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                <span className="flex items-center gap-1">
                  <Clock className="size-3" />
                  {formatDuration(s.duration)}
                </span>
                <span className="text-muted-foreground">
                  {s.waves ? s.waves + " waves" : "Recorded session"}
                </span>
                {s.report && (
                  <span className="flex items-center gap-1 text-primary">
                    <Leaf className="size-3" />
                    Observation added
                  </span>
                )}
              </div>
            </div>
            <Link to="/spots/$spotId" params={{ spotId: spot.id }} aria-label={`View ${spot.name}`}>
              <ArrowUpRight className="size-4 text-muted-foreground" />
            </Link>
          </article>
        );
      })}
    </div>
  );
}
