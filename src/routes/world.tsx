import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SiteFrame } from "@/components/site-public";
import { SiteScopeProvider, WORLD_SCOPE } from "@/lib/site-scope";

export const Route = createFileRoute("/world")({
  component: function WorldLayout() {
    return (
      <SiteScopeProvider scope={WORLD_SCOPE}>
        <SiteFrame>
          <Outlet />
        </SiteFrame>
      </SiteScopeProvider>
    );
  },
});
