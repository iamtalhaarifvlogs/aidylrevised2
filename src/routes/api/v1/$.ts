import { createFileRoute } from "@tanstack/react-router";
import { handlePhase1 } from "@/lib/carshipy-api.server";

export const Route = createFileRoute("/api/v1/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => handlePhase1(request, "GET", String(params._splat ?? "")),
      POST: ({ request, params }) => handlePhase1(request, "POST", String(params._splat ?? "")),
      OPTIONS: ({ request, params }) => handlePhase1(request, "OPTIONS", String(params._splat ?? "")),
    },
  },
});
