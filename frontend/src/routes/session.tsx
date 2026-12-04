import { createFileRoute } from "@tanstack/react-router";
import { SessionPage } from "@/features/session";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/session")({
  validateSearch: (search: Record<string, unknown>): { spot?: string } =>
    typeof search["spot"] === "string" ? { spot: search["spot"] } : {},
  head: () =>
    pageHead(
      "Track your surf session",
      "A distraction-free local surf session timer, session summary and environmental reporting.",
    ),
  component: SessionRoute,
});
function SessionRoute() {
  const { spot } = Route.useSearch();
  return <SessionPage spotId={spot ?? "la-graviere"} />;
}
