import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/features/dashboard";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/dashboard")({
  head: () =>
    pageHead(
      "Your surf dashboard",
      "Prepare your next session with Open-Meteo coastal forecasts and your surfing activity.",
    ),
  component: DashboardPage,
});
