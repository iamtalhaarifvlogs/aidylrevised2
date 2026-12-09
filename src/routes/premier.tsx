import { createFileRoute } from "@tanstack/react-router";
import { PremierDesk } from "@/components/premier-desk";

export const Route = createFileRoute("/premier")({ component: PremierDesk });
