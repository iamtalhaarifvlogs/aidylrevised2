import { createFileRoute } from "@tanstack/react-router";
import { json, phase1Catalog } from "@/lib/carshipy-api.server";

export const Route = createFileRoute("/api/v1/")({
  server: {
    handlers: {
      GET: () => json(200, phase1Catalog()),
    },
  },
});
