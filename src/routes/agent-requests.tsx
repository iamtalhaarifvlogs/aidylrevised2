import { createFileRoute } from "@tanstack/react-router";
import { AgentRequests } from "@/components/agent-requests";

export const Route = createFileRoute("/agent-requests")({
  component: function AgentRequestsPage() {
    return (
      <main className="px-4 py-8 md:px-8">
        <AgentRequests />
      </main>
    );
  },
});
