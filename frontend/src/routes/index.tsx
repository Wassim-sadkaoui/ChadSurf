import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/features/home";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Ride the waves. Protect the ocean.",
      "Find your next wave and turn every surf session into a contribution to coastal protection.",
    ),
  component: HomePage,
});
