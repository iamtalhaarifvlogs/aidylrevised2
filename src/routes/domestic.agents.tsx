import { createFileRoute } from "@tanstack/react-router";
import { AgentDesk } from "@/components/agent-desk";

export const Route = createFileRoute("/domestic/agents")({ component: AgentDesk });
