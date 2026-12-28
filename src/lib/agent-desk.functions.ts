import { createServerFn } from "@tanstack/react-start";
import type { Row } from "@/lib/crm/schema";

const API = "https://mbz2lmd7ud.execute-api.us-east-2.amazonaws.com/default/crm_data";

async function agents(): Promise<Row[]> {
  const res = await fetch(`${API}?TableName=${encodeURIComponent("tbl_agents")}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Could not read the agent list.");
  const json = (await res.json()) as { Items?: Row[] };
  return Array.isArray(json.Items) ? json.Items : [];
}

export const agentSignIn = createServerFn({ method: "POST" })
  .validator((data: { email: string; password: string }) => {
    const email = String(data?.email ?? "").trim().toLowerCase();
    const password = String(data?.password ?? "");
    if (!email || !password) throw new Error("Email and password are required.");
    return { email, password };
  })
  .handler(async ({ data }) => {
    const match = (await agents()).find((row) => String(row.email ?? "").toLowerCase() === data.email && String(row.password ?? "") === data.password);
    if (!match) throw new Error("Those details do not match an agent.");
    if (match.active === false || String(match.status ?? "").toLowerCase() === "inactive") throw new Error("This agent is not active.");
    return { agent: match };
  });

export const agentByPk = createServerFn({ method: "GET" })
  .validator((data: { pk: string }) => {
    const pk = String(data?.pk ?? "").trim();
    if (!pk) throw new Error("Agent is required.");
    return { pk };
  })
  .handler(async ({ data }) => {
    const match = (await agents()).find((row) => String(row.pk ?? "") === data.pk);
    if (!match) throw new Error("That agent is no longer on the desk.");
    return { agent: match };
  });
