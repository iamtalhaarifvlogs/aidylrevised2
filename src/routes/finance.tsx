import { createFileRoute } from "@tanstack/react-router";
import { FinanceDesk } from "@/components/finance-desk";

export const Route = createFileRoute("/finance")({ component: FinanceDesk });
