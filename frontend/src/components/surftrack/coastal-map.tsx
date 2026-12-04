import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Minus, MapPin, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SurfSpot } from "@/types/surftrack";
export function CoastalMap({
  spots,
  pollution = false,
}: {
  spots: SurfSpot[];
  pollution?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const mapped = spots.filter((item) => item.x >= 0 && item.y >= 0);
  const spot = mapped.find((s) => s.id === selected);
  return (
    <div className="coastal-map" aria-label="Interactive demonstration map of the Basque coast">
      <div
        className="absolute inset-0 origin-center transition-transform"
        style={{ transform: `scale(${zoom})` }}
      >
        <svg
          className="map-drawing"
          viewBox="0 0 600 600"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="map-land"
            d="M310 0 L600 0 L600 600 L450 600 Q410 540 385 500 Q358 430 338 380 Q310 340 310 290 Q302 240 301 185 Q298 100 310 0Z"
          />
          <path className="map-road" d="M350 0 Q330 200 350 300 Q400 400 460 600" />
          <path className="map-road" d="M360 175 L600 130 M350 315 L600 330 M400 460 L600 420" />
          <path
            className="map-minor"
            d="M400 0 Q380 170 420 300 Q450 440 520 600 M500 0 L500 600 M300 90 L600 90 M320 220 L600 220 M360 390 L600 390"
          />
          <text x="363" y="125" className="map-label">
            SEIGNOSSE
          </text>
          <text x="367" y="185" className="map-label">
            HOSSEGOR
          </text>
          <text x="385" y="345" className="map-label">
            BIARRITZ
          </text>
          <text x="437" y="475" className="map-label">
            SAINT-JEAN-DE-LUZ
          </text>
          <text x="475" y="555" className="map-label">
            HENDAYE
          </text>
        </svg>
        <span className="map-ocean-label">Bay of Biscay</span>
        {mapped.map((s) => (
          <div
            key={s.id}
            className={`map-pin ${selected === s.id ? "selected" : ""}`}
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
          >
            <Button
              size="sm"
              variant="default"
              aria-label={`Select ${s.name} on map`}
              onClick={() => setSelected(s.id)}
            >
              <MapPin className="size-3" />
              {pollution ? `${s.observations} obs.` : `${s.wave}m`}
            </Button>
          </div>
        ))}
      </div>
      <div className="map-tools">
        <Button
          variant="outline"
          size="icon"
          aria-label="Zoom in"
          onClick={() => setZoom((z) => Math.min(1.6, z + 0.2))}
        >
          <Plus />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Zoom out"
          onClick={() => setZoom((z) => Math.max(1, z - 0.2))}
        >
          <Minus />
        </Button>
      </div>
      <div className="map-caption">
        {spot ? (
          <div className="flex items-center justify-between">
            <div>
              <strong>{spot.name}</strong>
              <p className="mt-1 text-muted-foreground">
                {spot.region}
                {pollution ? ` · ${spot.observations} community observations` : ""}
              </p>
            </div>
            <Link to="/spots/$spotId" params={{ spotId: spot.id }} aria-label={`Open ${spot.name}`}>
              <ArrowUpRight className="size-5 text-primary" />
            </Link>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span>
              Basque coast{" "}
              <span className="text-muted-foreground">· {mapped.length} mapped locations</span>
            </span>
            <span className="text-[10px] text-muted-foreground">ILLUSTRATIVE MAP</span>
          </div>
        )}
      </div>
    </div>
  );
}
