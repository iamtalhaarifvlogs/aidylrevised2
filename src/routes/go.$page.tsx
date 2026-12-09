import { createFileRoute } from "@tanstack/react-router";
import { SitePage } from "@/components/site-public";

export const Route = createFileRoute("/go/$page")({
  component: function PublicPage() {
    const { page } = Route.useParams();
    return <SitePage page={page} />;
  },
});
