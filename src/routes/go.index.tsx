import { createFileRoute } from "@tanstack/react-router";
import { SitePage } from "@/components/site-public";

export const Route = createFileRoute("/go/")({
  component: function Home() {
    return <SitePage page="home" />;
  },
});
