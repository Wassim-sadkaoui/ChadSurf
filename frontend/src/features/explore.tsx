import { useState } from "react";
import { Search, Heart, Map, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/surftrack/page-header";
import { SpotCard } from "@/components/surftrack/spot-card";
import { CoastalMap } from "@/components/surftrack/coastal-map";
import { EmptyState, SafetyNote } from "@/components/surftrack/states";

import { useSurfTrack } from "@/hooks/use-surftrack";
import { filterSpots } from "@/utils/surftrack";
export function ExplorePage() {
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("All coastlines");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [view, setView] = useState<"map" | "grid">("grid");
  const { favorites, spots, account } = useSurfTrack();
  const filtered = filterSpots(spots, search, country, onlyFavorites, favorites);
  return (
    <div className="container-wide page-content">
      <PageHeader
        eyebrow="FOLLOW THE SWELL"
        title="Your next wave is out there."
        description="Explore the Basque coast, discover a new break, or return to an old favorite."
      />
      <div className="filter-bar">
        <label className="search-field">
          <Search className="size-4 text-muted-foreground" />
          <input
            aria-label="Search surf spots"
            placeholder="Search a spot, town or coastline…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          className="select-field"
          aria-label="Filter coastline"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
        >
          <option>All coastlines</option>
          {[...new Set(spots.map((spot) => spot.country))].sort().map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <Button
          variant={onlyFavorites ? "secondary" : "outline"}
          onClick={() => setOnlyFavorites(!onlyFavorites)}
          aria-pressed={onlyFavorites}
          disabled={!account}
        >
          <Heart />
          Favorites
        </Button>
        <div className="segmented">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Grid view"
            data-active={view === "grid"}
            onClick={() => setView("grid")}
          >
            <LayoutGrid />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Map view"
            data-active={view === "map"}
            onClick={() => setView("map")}
          >
            <Map />
          </Button>
        </div>
      </div>
      <div className="mb-6 flex items-center justify-between text-xs">
        <p>
          <strong>{filtered.length} spots</strong>
          <span className="text-muted-foreground"> along the coastline</span>
        </p>
        <span className="text-muted-foreground">Illustrative forecasts</span>
      </div>
      {filtered.length ? (
        <div className={view === "map" ? "map-layout" : ""}>
          <div className="spot-grid">
            {filtered.map((s) => (
              <SpotCard key={s.id} spot={s} />
            ))}
          </div>
          {view === "map" && <CoastalMap spots={filtered} />}
        </div>
      ) : (
        <EmptyState />
      )}
      <div className="mt-10">
        <SafetyNote />
      </div>
    </div>
  );
}
