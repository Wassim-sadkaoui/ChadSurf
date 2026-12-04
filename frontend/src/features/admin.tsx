import { useState } from "react";
import { Download, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { PageHeader, StatGrid } from "@/components/surftrack/page-header";
import { ActivityChart, PollutionChart } from "@/components/surftrack/charts";
import { CoastalMap } from "@/components/surftrack/coastal-map";
import { SafetyNote, EmptyState } from "@/components/surftrack/states";
import { useQuery } from "@tanstack/react-query";
import { useSurfTrack } from "@/hooks/use-surftrack";
import { api, request } from "@/services/api";
import type { ResearchObservation } from "@/types/surftrack";

interface ResearchData {
  sessions: number;
  exposureHours: number;
  averageDuration: number;
  surfers: number;
  reports: number;
  observations: number;
  completionRate: number | null;
  pollutionReportingRate: number | null;
  months: { month: string; sessions: number; reports: number; hours: number }[];
  seasons: { season: string; sessions: number; reports: number; hours: number }[];
  productAnswers: { productAnswer: string; reports: number }[];
  categories: { name: string; value: number }[];
  observationRows: ResearchObservation[];
  spots: { spotId: string; name: string; exposureHours: number }[];
  products: { product: string; reports: number }[];
  activity: Record<string, number | null>;
}
const categories = [
  "Plastic & packaging",
  "Fishing gear",
  "Glass & metal",
  "Oil traces",
  "Unusual foam",
  "Unusual water color",
  "Other rubbish",
  "Other",
];

export function AdminPage() {
  const { account, spots } = useSurfTrack();
  const [filters, setFilters] = useState({
    from: "",
    to: "",
    spotId: "",
    city: "",
    country: "",
    category: "",
    reportStatus: "",
  });
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    const midnight = new Date(value + "T00:00:00Z");
    if (key === "to") midnight.setUTCDate(midnight.getUTCDate() + 1);
    params.set(key, key === "from" || key === "to" ? midnight.toISOString() : value);
  }
  const query = params.toString();
  const result = useQuery({
    queryKey: ["research", account?.id, query],
    queryFn: () => api<ResearchData>(`admin/statistics?${query}`),
    retry: false,
  });
  const update = (field: keyof typeof filters, value: string) =>
    setFilters((old) => ({ ...old, [field]: value }));
  const aggregate = result.data;
  const filtered = aggregate?.observationRows ?? [];
  const distribution = aggregate?.categories ?? [];
  const visibleSpots = spots.filter((spot) =>
    aggregate?.spots.some((item) => item.spotId === spot.id),
  );
  const exportCSV = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const response = await request(`admin/export?${query}`);
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "chadsurf-research.csv";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportOpen(false);
      toast.success("Research observations exported.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setExporting(false);
    }
  };
  const percent = (value: number | null) => (value === null ? "—" : `${(value * 100).toFixed(1)}%`);
  return (
    <div className="container-wide page-content">
      <PageHeader
        eyebrow="SURFRIDER · COASTAL RESEARCH"
        title="A clearer picture of our coast."
        description="Environmental monitoring through the lens of the surfing community."
      >
        <Button variant="outline" disabled={!aggregate} onClick={() => setExportOpen(true)}>
          <Download />
          Export data
        </Button>
      </PageHeader>
      <div className="mb-7 flex items-start gap-3 rounded-md bg-secondary p-4 text-xs leading-6">
        <FlaskConical className="mt-1 size-4 shrink-0 text-primary" />
        <p>
          Only consenting surfers’ completed sessions are included. Community observations are not
          confirmed contamination, and recorded duration is not measured seawater exposure.
        </p>
      </div>
      <div className="filter-bar flex-wrap">
        <label className="field">
          From (UTC)
          <input
            type="date"
            value={filters.from}
            onChange={(e) => update("from", e.target.value)}
          />
        </label>
        <label className="field">
          Through (UTC)
          <input type="date" value={filters.to} onChange={(e) => update("to", e.target.value)} />
        </label>
        {(
          [
            ["spotId", "Surf spot", spots.map((spot) => [spot.id, spot.name])],
            [
              "city",
              "City",
              [...new Set(spots.map((spot) => spot.city))].map((city) => [city, city]),
            ],
            [
              "country",
              "Country",
              [...new Set(spots.map((spot) => spot.country))].map((country) => [country, country]),
            ],
            ["category", "Pollution category", categories.map((category) => [category, category])],
            [
              "reportStatus",
              "Report status",
              [
                ["COMPLETE", "Complete"],
                ["DRAFT", "Draft"],
              ],
            ],
          ] as const
        ).map(([field, label, options]) => (
          <label className="field" key={field}>
            {label}
            <select
              aria-label={label}
              value={filters[field]}
              onChange={(e) => update(field, e.target.value)}
            >
              <option value="">All</option>
              {options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {result.isPending && <p role="status">Loading research results…</p>}
      {result.error && (
        <p role="alert">
          {result.error.message} <Button onClick={() => void result.refetch()}>Retry</Button>
        </p>
      )}
      {aggregate && (
        <>
          <StatGrid
            stats={[
              {
                label: "Recorded sessions",
                value: aggregate.sessions.toLocaleString("en"),
                detail: "Consented, completed sessions",
              },
              {
                label: "Estimated seawater exposure",
                value: `${aggregate.exposureHours.toFixed(1)} h`,
                detail: "Session durations · Not measured exposure",
              },
              {
                label: "Observation records",
                value: String(filtered.length),
                detail: "Unverified community observations",
              },
              {
                label: "Coastal locations",
                value: String(aggregate.spots.length),
                detail: "Locations with recorded activity",
              },
              {
                label: "Active surfers",
                value: String(aggregate.surfers),
                detail: "Distinct consenting participants",
              },
              {
                label: "Average session",
                value: `${(aggregate.averageDuration / 60).toFixed(1)} min`,
                detail: "Recorded duration",
              },
              {
                label: "Completed reports",
                value: String(aggregate.reports),
                detail: `${percent(aggregate.completionRate)} of matching sessions`,
              },
              {
                label: "Sessions reporting pollution",
                value: percent(aggregate.pollutionReportingRate),
                detail: "Among sessions with assessed conditions",
              },
            ]}
          />
          <div className="two-col">
            <section>
              <h2 className="panel-title">A coast worth paying attention to.</h2>
              <p className="mb-5 text-xs text-muted-foreground">
                Geographical distribution · Illustrative observation map
              </p>
              <CoastalMap
                spots={visibleSpots.map((s) => ({
                  ...s,
                  observations: filtered.filter((o) => o.spotId === s.id).length,
                }))}
                pollution
              />
            </section>
            <section>
              <h2 className="panel-title">What the community is noticing.</h2>
              <p className="text-xs text-muted-foreground">Observed categories · Current filters</p>
              {distribution.length ? (
                <PollutionChart data={distribution} />
              ) : (
                <EmptyState title="No observations in this selection" />
              )}
              <SafetyNote />
            </section>
          </div>
          <div className="two-col mt-12 border-t border-border pt-9">
            <section>
              <h2 className="panel-title">The seasonal rhythm.</h2>
              <p className="mb-3 text-xs text-muted-foreground">
                Completed sessions and reports · Current filters
              </p>
              <ActivityChart data={aggregate.months} research />
              <ul className="text-sm">
                {aggregate.seasons.map((item) => (
                  <li key={item.season}>
                    {item.season}: {item.sessions} sessions · {item.reports} reports ·{" "}
                    {item.hours.toFixed(1)} h
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h2 className="panel-title">Across the coastline.</h2>
              <p className="mb-3 text-xs text-muted-foreground">
                Community observations per location · Current filters
              </p>
              {visibleSpots.map((s) => {
                const count = filtered
                  .filter((o) => o.spotId === s.id)
                  .reduce((sum, o) => sum + o.count, 0);
                const max = Math.max(
                  1,
                  ...visibleSpots.map((x) =>
                    filtered.filter((o) => o.spotId === x.id).reduce((sum, o) => sum + o.count, 0),
                  ),
                );
                return (
                  <div key={s.id} className="py-3">
                    <div className="mb-2 flex justify-between text-xs">
                      <span>{s.name}</span>
                      <strong>{count}</strong>
                    </div>
                    <div className="h-1.5 w-full rounded-sm bg-muted">
                      <div
                        className="h-full rounded-sm bg-primary"
                        style={{ width: `${(count / max) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
          <section className="mt-10 border-t border-border pt-8">
            <div className="section-heading">
              <div>
                <h2>Observations, in detail.</h2>
                <p>Unverified community records. Not laboratory measurements.</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="research-table">
                <thead>
                  <tr>
                    {["Record", "Location", "Date", "Category", "Observations", "Source"].map(
                      (h) => (
                        <th key={h}>{h}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((o) => (
                    <tr key={o.id}>
                      <td className="text-muted-foreground">{o.id}</td>
                      <td className="font-semibold">
                        {spots.find((s) => s.id === o.spotId)?.name}
                      </td>
                      <td className="whitespace-nowrap">{o.date}</td>
                      <td>
                        <span className="condition-pill warning">{o.category}</span>
                      </td>
                      <td>{o.count}</td>
                      <td className="text-muted-foreground">Community</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && <EmptyState />}
          </section>
          <section className="two-col mt-10">
            <div>
              <h2 className="panel-title">Reported product use</h2>
              {aggregate.products.length ? (
                <ul>
                  {aggregate.products.map((item) => (
                    <li key={item.product}>
                      {item.product}: {item.reports}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No selections recorded.</p>
              )}
              <ul className="mt-2 text-sm">
                {aggregate.productAnswers.map((item) => (
                  <li key={item.productAnswer}>
                    {item.productAnswer.toLowerCase()}: {item.reports} reports
                  </li>
                ))}
              </ul>
              <h2 className="panel-title mt-5">Estimated exposure by spot</h2>
              <ul>
                {aggregate.spots.map((spot) => (
                  <li key={spot.spotId}>
                    {spot.name}: {spot.exposureHours.toFixed(1)} h
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="panel-title">People and boats</h2>
              <ul>
                {Object.entries({
                  swimmers: "Swimmers",
                  surfers: "Surfers",
                  participants: "Other participants",
                  fishing: "Fishing boats",
                  leisure: "Leisure boats",
                  sailing: "Sailing boats",
                }).map(([key, label]) => (
                  <li key={key}>
                    {label}: {aggregate.activity[key] ?? "Unknown"} (
                    {aggregate.activity[key + "Answered"]} reports answered)
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Export coastal observations</DialogTitle>
            <DialogDescription>
              Download {filtered.length} unverified observations matching your filters. The export
              omits contact information, internal identifiers, coordinates and free text.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4 rounded-md border border-border p-4 text-sm">
            <strong>CSV spreadsheet</strong>
            <p className="mt-1 text-xs text-muted-foreground">
              Location, date, category, observation count and source.
            </p>
          </div>
          <Button disabled={exporting || !aggregate} onClick={() => void exportCSV()}>
            <Download />
            Download CSV
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
