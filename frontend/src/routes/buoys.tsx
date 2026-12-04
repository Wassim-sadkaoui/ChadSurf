import { createFileRoute } from "@tanstack/react-router";
import { BuoysPage } from "@/features/buoys";
import { pageHead } from "@/utils/metadata";

export const Route = createFileRoute("/buoys")({
  validateSearch: (search: Record<string, unknown>) => ({
    spot: typeof search["spot"] === "string" ? search["spot"] : undefined,
  }),
  head: () =>
    pageHead("Buoy monitor", "Follow ChadSurf's simulated coastal water monitoring stations."),
  component: BuoyRoute,
});

function BuoyRoute() {
  const { spot } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <BuoysPage spotId={spot} onSelect={(spot) => void navigate({ search: { spot } })} />;
}
