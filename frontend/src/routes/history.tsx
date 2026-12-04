import { createFileRoute } from "@tanstack/react-router";
import { HistoryPage } from "@/features/history";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/history")({
  head: () =>
    pageHead(
      "Your session history",
      "Your surf sessions, time in the water and environmental contributions.",
    ),
  component: HistoryPage,
});
