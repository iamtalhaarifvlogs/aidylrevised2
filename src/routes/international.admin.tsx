import { createFileRoute } from "@tanstack/react-router";
import { DomesticAdmin } from "@/components/domestic-admin";
import { INTERNATIONAL_POC, PocProvider } from "@/lib/poc-brand";

export const Route = createFileRoute("/international/admin")({
  component: function InternationalAdminPage() {
    return (
      <PocProvider brand={INTERNATIONAL_POC}>
        <DomesticAdmin />
      </PocProvider>
    );
  },
});
