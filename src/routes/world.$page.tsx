import { createFileRoute } from "@tanstack/react-router";
import { SitePage } from "@/components/site-public";

export const Route = createFileRoute("/world/$page")({
  component: function WorldPage() {
    const { page } = Route.useParams();
    return <SitePage page={page} />;
  },
});
