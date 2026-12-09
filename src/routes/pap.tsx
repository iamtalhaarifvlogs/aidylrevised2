import { createFileRoute } from "@tanstack/react-router";
import { PremierSite } from "@/components/premier-site";

export const Route = createFileRoute("/pap")({ component: PremierSite });
