import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/international")({
  component: function InternationalLayout() {
    return <Outlet />;
  },
});
