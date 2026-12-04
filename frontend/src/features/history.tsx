import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, StatGrid } from "@/components/surftrack/page-header";
import { SessionList } from "@/components/surftrack/session-list";
import { EmptyState } from "@/components/surftrack/states";
import { useSurfTrack } from "@/hooks/use-surftrack";

import { sessionStats, formatDuration } from "@/utils/surftrack";
export function HistoryPage() {
  const { sessions, spots } = useSurfTrack();
  const [search, setSearch] = useState("");
  const [report, setReport] = useState("all");
  const [month, setMonth] = useState("all");
  const filtered = sessions.filter((s) => {
    const spot = spots.find((spot) => spot.id === s.spotId);
    return (
      (!search || `${spot?.name} ${spot?.region}`.toLowerCase().includes(search.toLowerCase())) &&
      (report === "all" || (report === "reported" ? s.report : !s.report)) &&
      (month === "all" || s.date.slice(0, 7) === month)
    );
  });
  const stats = sessionStats(filtered);
  return (
    <div className="container-wide page-content">
      <PageHeader
        eyebrow="YOUR SALTWATER STORY"
        title="Every session has a story."
        description="The waves you found. The time you took. The coast you helped protect."
      >
        <Button asChild>
          <Link to="/session" search={{ spot: "la-graviere" }}>
            <Play />
            Start a session
          </Link>
        </Button>
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Surf sessions", value: String(stats.total), detail: "In this selection" },
          {
            label: "Time in the water",
            value: `${stats.hours.toFixed(1)} h`,
            detail: "A little closer to the ocean",
          },
          {
            label: "Average duration",
            value: formatDuration(stats.average),
            detail: "At your own pace",
          },
          {
            label: "Reports contributed",
            value: String(stats.reports),
            detail: "Eyes on our coast",
          },
        ]}
      />
      <div className="filter-bar">
        <label className="search-field">
          <Search className="size-4" />
          <input
            aria-label="Search sessions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your sessions by location…"
          />
        </label>
        <select
          className="select-field"
          aria-label="Filter month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        >
          <option value="all">All dates</option>
          <option value="2026-12">December 2026</option>
          <option value="2026-11">November 2026</option>
        </select>
        <select
          className="select-field"
          aria-label="Filter reports"
          value={report}
          onChange={(e) => setReport(e.target.value)}
        >
          <option value="all">All sessions</option>
          <option value="reported">With observation</option>
          <option value="unreported">Without observation</option>
        </select>
      </div>
      {filtered.length ? (
        <SessionList sessions={filtered} />
      ) : (
        <EmptyState
          title="No sessions match these filters"
          message="Try another location or date range."
        />
      )}
      <p className="mt-7 text-xs text-muted-foreground">
        Completed surf sessions are saved to your account.
      </p>
    </div>
  );
}
