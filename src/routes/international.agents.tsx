import { createFileRoute } from "@tanstack/react-router";
import { AgentDesk } from "@/components/agent-desk";
import { INTERNATIONAL_POC, PocProvider } from "@/lib/poc-brand";

export const Route = createFileRoute("/international/agents")({
  component: function InternationalAgentsPage() {
    return (
      <PocProvider brand={INTERNATIONAL_POC}>
        <AgentDesk />
      </PocProvider>
    );
  },
});
