import { createFileRoute } from "@tanstack/react-router";
import { DomesticAdmin } from "@/components/domestic-admin";

export const Route = createFileRoute("/domestic/admin")({ component: DomesticAdmin });
