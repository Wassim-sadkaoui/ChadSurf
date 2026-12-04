import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/features/admin";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/admin")({
  head: () =>
    pageHead(
      "Surfrider coastal research",
      "Explore simulated environmental observations and geographical surfing activity in the Surfrider research preview.",
    ),
  component: AdminPage,
});
