import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SiteFrame } from "@/components/site-public";

export const Route = createFileRoute("/go")({
  component: function GoLayout() {
    return (
      <SiteFrame>
        <Outlet />
      </SiteFrame>
    );
  },
});
