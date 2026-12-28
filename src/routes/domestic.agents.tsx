import { createFileRoute } from "@tanstack/react-router";
import { AgentDesk } from "@/components/agent-desk";
import { DOMESTIC_POC, PocProvider } from "@/lib/poc-brand";

export const Route = createFileRoute("/domestic/agents")({
  component: function DomesticAgentsPage() {
    return (
      <PocProvider brand={DOMESTIC_POC}>
        <AgentDesk />
      </PocProvider>
    );
  },
});

