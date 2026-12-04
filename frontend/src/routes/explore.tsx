import { createFileRoute } from "@tanstack/react-router";
import { ExplorePage } from "@/features/explore";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/explore")({
  head: () =>
    pageHead(
      "Explore the coastline",
      "Discover surf spots on the Basque coast with marine forecasts and community observations.",
    ),
  component: ExplorePage,
});
