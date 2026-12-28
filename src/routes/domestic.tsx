import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/domestic")({
  component: function DomesticLayout() {
    return <Outlet />;
  },
});

