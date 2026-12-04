import { createFileRoute } from "@tanstack/react-router";
import { ReportPage } from "@/features/report";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/report")({
  validateSearch: (search: Record<string, unknown>): { spot?: string; session?: string } => {
    const spot = search["spot"];
    const session = search["session"];
    return {
      ...(typeof spot === "string" ? { spot } : {}),
      ...(typeof session === "string" ? { session } : {}),
    };
  },
  head: () =>
    pageHead(
      "Make a coastal observation",
      "Record people, boats, visible pollution and environmental observations after a completed surf session.",
    ),
  component: ReportRoute,
});
function ReportRoute() {
  const { spot, session } = Route.useSearch();
  return <ReportPage key={session ?? spot} spotId={spot} sessionId={session} />;
}
