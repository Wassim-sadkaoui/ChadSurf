import { createFileRoute } from "@tanstack/react-router";
import { SpotDetailPage } from "@/features/spot-detail";
import { pageHead } from "@/utils/metadata";
import { demoService } from "@/services/demo-service";
export const Route = createFileRoute("/spots/$spotId")({
  head: ({ params }) =>
    pageHead(
      `${demoService.getSpot(params.spotId)?.name ?? "Surf spot"} forecast`,
      "Open-Meteo marine forecasts, sea levels, surf conditions and community coastal observations.",
    ),
  component: SpotRoute,
});
function SpotRoute() {
  const { spotId } = Route.useParams();
  return <SpotDetailPage spotId={spotId} />;
}
