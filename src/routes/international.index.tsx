import { createFileRoute } from "@tanstack/react-router";
import { DomesticDesk } from "@/components/domestic-desk";
import { INTERNATIONAL_POC } from "@/lib/poc-brand";

export const Route = createFileRoute("/international/")({
  component: function InternationalHome() {
    return <DomesticDesk brand={INTERNATIONAL_POC} />;
  },
});
