import { spots, hourlyForecast, weeklyForecast, researchObservations } from "@/mock-data/surftrack";
// Replace this browser-safe adapter with the team's data integration. No network calls or persistence.
export const demoService = {
  getSpots: () => spots,
  getSpot: (id: string) => spots.find((s) => s.id === id),
  getForecast: (period: "hourly" | "weekly") =>
    period === "hourly" ? hourlyForecast : weeklyForecast,
  getObservations: () => researchObservations,
};
