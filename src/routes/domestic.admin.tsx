import { createFileRoute } from "@tanstack/react-router";
import { DomesticAdmin } from "@/components/domestic-admin";
import { DOMESTIC_POC, PocProvider } from "@/lib/poc-brand";

export const Route = createFileRoute("/domestic/admin")({
  component: function DomesticAdminPage() {
    return (
      <PocProvider brand={DOMESTIC_POC}>
        <DomesticAdmin />
      </PocProvider>
    );
  },
});

