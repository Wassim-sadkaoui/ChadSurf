import { describe, expect, it } from "vitest";
import { formatTimer, sessionStats, filterSpots } from "./surftrack";
import type { SurfSpot } from "@/types/surftrack";

describe("Local surfing demonstration logic", () => {
  it("formats the working session timer across hours", () => {
    expect(formatTimer(3661)).toBe("01:01:01");
    expect(formatTimer(0)).toBe("00:00:00");
  });
  it("computes session hours, average duration and environmental reports", () => {
    const stats = sessionStats([
      { id: "1", spotId: "a", date: "2026-12-03", duration: 3600, waves: 0, report: true },
      { id: "2", spotId: "b", date: "2026-12-02", duration: 1800, waves: 0, report: false },
    ]);
    expect(stats).toEqual({ total: 2, hours: 1.5, average: 2700, reports: 1 });
  });
  it("combines search, location filtering and favorites", () => {
    const base = {
      image: "",
      wave: "1.0–1.5",
      wind: 5,
      period: 11,
      quality: "Good" as const,
      type: "Beach break",
      observations: 0,
      x: 50,
      y: 50,
    };
    const spots: SurfSpot[] = [
      { ...base, id: "a", name: "Côte des Basques", region: "Biarritz", country: "France" },
      { ...base, id: "b", name: "Zarautz", region: "Basque Country", country: "Spain" },
    ];
    expect(filterSpots(spots, "biarritz", "France", true, ["a"]).map((s) => s.id)).toEqual(["a"]);
    expect(filterSpots(spots, "", "Spain", true, ["a"])).toEqual([]);
  });
});
