import { createFileRoute } from "@tanstack/react-router";
import { DomesticDesk } from "@/components/domestic-desk";

export const Route = createFileRoute("/domestic/")({ component: DomesticDesk });
