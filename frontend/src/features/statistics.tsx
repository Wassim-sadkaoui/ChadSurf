import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Leaf, ArrowUpRight, MapPin } from "lucide-react";
import { PageHeader, StatGrid } from "@/components/surftrack/page-header";
import { ActivityChart } from "@/components/surftrack/charts";
import { useSurfTrack } from "@/hooks/use-surftrack";

import { sessionStats, formatDuration } from "@/utils/surftrack";
import { SafetyNote } from "@/components/surftrack/states";
export function StatisticsPage() {
  const { sessions, spots, statistics } = useSurfTrack();
  const [period, setPeriod] = useState("all");
  const month = new Date().toISOString().slice(0, 7);
  const filtered = period === "month" ? sessions.filter((s) => s.date.startsWith(month)) : sessions;
  const stats = period === "all" && statistics ? statistics : sessionStats(filtered);
  const months = [...new Set(filtered.map((session) => session.date.slice(0, 7)))].sort();
  const activity = months
    .map((month) => ({
      month,
      ...sessionStats(filtered.filter((session) => session.date.startsWith(month))),
    }))
    .map(({ month, hours, total, reports }) => ({ month, hours, sessions: total, reports }));
  const ranked = spots
    .map((spot) => ({ ...spot, total: filtered.filter((s) => s.spotId === spot.id).length }))
    .filter((s) => s.total > 0)
    .sort((a, b) => b.total - a.total);
  return (
    <div className="container-wide page-content">
      <PageHeader
        eyebrow="A PURPOSE IN EVERY SESSION"
        title="Your time in the ocean matters."
        description="A closer look at your surfing rhythm and the difference you’re making."
      >
        <select
          className="select-field"
          aria-label="Statistics period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="all">All time</option>
          <option value="month">This month (UTC)</option>
        </select>
      </PageHeader>
      <StatGrid
        stats={[
          { label: "Total sessions", value: String(stats.total), detail: "More days by the water" },
          {
            label: "Surfing hours",
            value: `${stats.hours.toFixed(1)} h`,
            detail: "Your seawater exposure estimate",
          },
          {
            label: "Average session",
            value: formatDuration(stats.average),
            detail: "Finding your own rhythm",
          },
          {
            label: "Environmental contributions",
            value: String(stats.reports),
            detail: "Community observations",
          },
        ]}
      />
      <div className="two-col">
        <section>
          <h2 className="panel-title">Your season, in motion.</h2>
          <p className="mb-5 text-xs text-muted-foreground">
            Monthly trends from your recorded sessions
          </p>
          {activity.length ? <ActivityChart data={activity} /> : <p>No sessions in this period.</p>}
        </section>
        <section>
          <h2 className="panel-title">Places you keep coming back to.</h2>
          {ranked.map((s) => (
            <Link
              key={s.id}
              to="/spots/$spotId"
              params={{ spotId: s.id }}
              className="flex items-center gap-4 border-b border-border py-4"
            >
              <img src={s.image} alt={s.name} className="size-14 rounded-md object-cover" />
              <div className="flex-1">
                <h3 className="text-sm font-semibold">{s.name}</h3>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3" />
                  {s.region}
                </p>
              </div>
              <span className="text-xs">{s.total} sessions</span>
              <ArrowUpRight className="size-4 text-primary" />
            </Link>
          ))}
        </section>
      </div>
      <section className="mt-12 border-t border-border pt-9">
        <div className="flex items-start gap-5">
          <Leaf className="size-8 shrink-0 text-primary" />
          <div>
            <h2 className="panel-title">Small actions. A shared future.</h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
              Your observations document visible conditions along the coastline. Together,
              consistent contributions can support a better understanding of our environment.
            </p>
            <Link
              to="/report"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary"
            >
              Contribute another observation
              <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </div>
        <div className="mt-8">
          <SafetyNote />
        </div>
      </section>
    </div>
  );
}
