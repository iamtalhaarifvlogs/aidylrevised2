import { listTable } from "@/lib/crm/gateway.functions";
import { useAidyl } from "@/lib/store";
import type { Row } from "@/lib/crm/schema";

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function stageNotice(update: Row, agent?: Row) {
  const name = text(update.agent_name) || "An agent";
  const lead = text(update.lead_name) || "a lead";
  const id = text(update.lead_id);
  const place = text(agent?.responsibility) || text(agent?.location) || "Premier Auto Plus";
  const next = text(update.agent_status) || text(update.stage) || "a new stage";
  const prev = text(update.previous_stage);
  const from = prev ? ` from ${prev}` : "";
  const note = text(update.note);
  return {
    title: `${name} updated the stage of ${lead}`,
    body: `${name} updated the stage of ${lead}${id ? ` (${id})` : ""}, a lead in their responsibility (${place})${from} to ${next}.${note ? ` ${note}` : ""}`,
  };
}

export function profileNotice(update: Row, agent?: Row) {
  const name = text(update.agent_name) || "An agent";
  const place = text(agent?.responsibility) || text(agent?.location) || "Premier Auto Plus";
  return {
    title: `${name} requested a profile change`,
    body: `${name} asked to change their profile. They are responsible for ${place}. Approve or reject it. Nothing is written until you do.`,
  };
}

let started = false;

export function startAgentNotices() {
  if (started || typeof window === "undefined") return;
  started = true;
  const run = async () => {
    try {
      const [updates, agents] = await Promise.all([
        listTable({ data: { table: "tbl_agent_updates" } }),
        listTable({ data: { table: "tbl_agents" } }),
      ]);
      const byId = new Map(agents.items.map((row) => [text(row.pk), row]));
      const seen = new Set(useAidyl.getState().notices.map((item) => item.recommendationId).filter(Boolean));
      for (const row of updates.items) {
        const pk = text(row.pk);
        if (!pk || seen.has(pk)) continue;
        const agent = byId.get(text(row.agent_id));
        if (text(row.kind) === "profile_request" && text(row.status) === "pending") {
          const notice = profileNotice(row, agent);
          useAidyl.getState().pushNotice({ ...notice, href: "/agent-requests", kind: "urgent", recommendationId: pk });
          seen.add(pk);
        }
        if (text(row.kind) === "lead_update") {
          const notice = stageNotice(row, agent);
          useAidyl.getState().pushNotice({ ...notice, href: "/agent-requests", kind: "warning", recommendationId: pk });
          seen.add(pk);
        }
      }
    } catch {
      /* the next pass tries again */
    }
  };
  void run();
  window.setInterval(() => void run(), 20_000);
}
