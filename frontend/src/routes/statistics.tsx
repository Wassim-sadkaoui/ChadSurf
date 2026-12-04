import { createFileRoute } from "@tanstack/react-router";
import { StatisticsPage } from "@/features/statistics";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/statistics")({
  head: () =>
    pageHead(
      "Your surfing and ocean impact",
      "Explore personal activity trends and community environmental contributions.",
    ),
  component: StatisticsPage,
});
