import { createFileRoute } from "@tanstack/react-router";
import { SitePage } from "@/components/site-public";

export const Route = createFileRoute("/world/")({
  component: function WorldHome() {
    return <SitePage page="home" />;
  },
});
