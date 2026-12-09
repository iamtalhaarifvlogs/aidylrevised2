import { createFileRoute } from "@tanstack/react-router";
import { clearSessionCookie, cookieHeader, openSession, readSession, sessionCookie } from "@/lib/desk-lock.server";

export const Route = createFileRoute("/api/desk-session")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const session = readSession(cookieHeader(request));
        if (!session) {
          return Response.json({ ok: false }, { headers: { "Set-Cookie": clearSessionCookie() } });
        }
        return Response.json({ ok: true, expiresAt: session.expiresAt });
      },
      POST: async ({ request }) => {
        let body: { username?: string; password?: string } = {};
        try {
          body = (await request.json()) as { username?: string; password?: string };
        } catch {
          body = {};
        }
        const opened = openSession(String(body.username ?? ""), String(body.password ?? ""));
        if (!opened) {
          return Response.json({ ok: false }, { status: 401 });
        }
        const maxAge = Math.max(1, Math.floor((opened.expiresAt - Date.now()) / 1000));
        return Response.json(
          { ok: true, expiresAt: opened.expiresAt },
          { headers: { "Set-Cookie": sessionCookie(opened.token, maxAge) } },
        );
      },
      DELETE: async () => {
        return Response.json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie() } });
      },
    },
  },
});
