import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/features/profile";
import { pageHead } from "@/utils/metadata";
export const Route = createFileRoute("/profile")({
  head: () =>
    pageHead(
      "Your profile and preferences",
      "Manage your ChadSurf demo profile, favorite coastlines and privacy preferences.",
    ),
  component: ProfilePage,
});
