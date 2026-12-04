import type { SurfSession, SurfSpot } from "@/types/surftrack";
export function formatTimer(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return [Math.floor(safe / 3600), Math.floor((safe % 3600) / 60), safe % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}
export function sessionStats(sessions: SurfSession[]) {
  const seconds = sessions.reduce((sum, s) => sum + s.duration, 0);
  return {
    total: sessions.length,
    hours: seconds / 3600,
    average: sessions.length ? seconds / sessions.length : 0,
    reports: sessions.filter((s) => s.report).length,
  };
}
export function filterSpots(
  spots: SurfSpot[],
  search: string,
  country: string,
  favoritesOnly: boolean,
  favorites: string[],
) {
  const q = search.toLowerCase().trim();
  return spots.filter(
    (s) =>
      (!q || `${s.name} ${s.region}`.toLowerCase().includes(q)) &&
      (country === "All coastlines" || s.country === country) &&
      (!favoritesOnly || favorites.includes(s.id)),
  );
}
export function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(date),
  );
}
