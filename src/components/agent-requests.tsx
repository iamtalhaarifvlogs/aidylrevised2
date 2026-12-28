import { listTable, mutateTable } from "@/lib/crm/gateway.functions";
import type { JsonValue, Row } from "@/lib/crm/schema";
import { profileNotice, stageNotice } from "@/lib/agent-notices";
import { sameCompany, usePocOptional } from "@/lib/poc-brand";
import { useEffect, useState } from "react";

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function stamp() {
  return `${new Date().toISOString()}#${Math.random().toString(36).slice(2, 6)}`;
}

async function read(table: string) {
  const res = await listTable({ data: { table } });
  return res.items;
}

async function writeItem(table: string, item: Record<string, JsonValue>) {
  await mutateTable({ data: { op: "create", payload: { TableName: table, Item: item } } });
}

export function AgentRequests({ onBack }: { onBack?: () => void }) {
  const brand = usePocOptional();
  const [requests, setRequests] = useState<Row[]>([]);
  const [stages, setStages] = useState<Row[]>([]);
  const [agents, setAgents] = useState<Row[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const [updates, people] = await Promise.all([read("tbl_agent_updates"), read("tbl_agents")]);
    const allowed = new Set(
      people
        .filter((row) => !brand || sameCompany(row.company, brand.company))
        .map((row) => text(row.pk)),
    );
    const mine = (row: Row) => !brand || allowed.has(text(row.agent_id));
    setAgents(people.filter((row) => !brand || sameCompany(row.company, brand.company)));
    setRequests(updates.filter((row) => text(row.kind) === "profile_request" && text(row.status) === "pending" && mine(row)));
    setStages(
      updates
        .filter((row) => text(row.kind) === "lead_update" && mine(row))
        .sort((a, b) => text(b.created_at).localeCompare(text(a.created_at))),
    );
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not read agent requests."));
  }, []);

  function agentOf(id: string) {
    return agents.find((row) => text(row.pk) === id);
  }

  async function decide(row: Row, approved: boolean) {
    setError("");
    if (approved) {
      let proposed: Record<string, string> = {};
      try {
        proposed = JSON.parse(text(row.proposed_json)) as Record<string, string>;
      } catch {
        setError("That request could not be read.");
        return;
      }
      const names: Record<string, JsonValue> = {};
      const values: Record<string, JsonValue> = {};
      const parts: string[] = [];
      Object.entries(proposed).forEach(([key, value], index) => {
        if (!String(value).trim()) return;
        const stored: JsonValue = key === "shift_days" ? String(value).split(",").map((day) => day.trim()).filter(Boolean) : String(value).trim();
        names[`#f${index}`] = key;
        values[`:v${index}`] = stored;
        parts.push(`#f${index} = :v${index}`);
      });
      if (!parts.length) {
        setError("Nothing to apply.");
        return;
      }
      await mutateTable({
        data: {
          op: "update",
          payload: {
            TableName: "tbl_agents",
            Key: { pk: text(row.agent_id) },
            UpdateExpression: `SET ${parts.join(", ")}`,
            ExpressionAttributeNames: names,
            ExpressionAttributeValues: values,
          },
        },
      });
    }
    await writeItem("tbl_agent_updates", {
      pk: text(row.pk),
      agent_id: text(row.agent_id),
      agent_name: text(row.agent_name),
      kind: "profile_request",
      status: approved ? "approved" : "denied",
      note: text(row.note),
      proposed_json: text(row.proposed_json),
      created_at: text(row.created_at),
      decided_at: new Date().toISOString(),
      processed_by: "Aether",
    });
    const who = text(row.agent_name);
    await writeItem("tbl_workflow_logs", {
      lead_id: `agent:${text(row.agent_id)}`,
      timestamp: stamp(),
      workflowName: "domestic-agent-desk",
      action: approved ? "agent.profile_approved" : "agent.profile_denied",
      status: "recorded",
      message: `${approved ? "Approved" : "Rejected"} the profile change requested by ${who}. Their live profile ${approved ? "now includes" : "does not include"} that change.`,
      details: text(row.proposed_json),
      performed_by: "Admin",
    });
    await load();
  }

  return (
    <section>
      {onBack ? (
        <button type="button" onClick={onBack} className="text-sm text-brass">Dashboard</button>
      ) : null}
      <h1 className="mt-2 font-display text-4xl">Agent requests</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Profile changes wait here until you approve or reject them. A stage change names the agent, the lead, and the responsibility it sits in.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}

      <h2 className="mt-8 font-display text-3xl">Profile changes waiting</h2>
      {requests.length === 0 ? <p className="mt-3 text-sm text-muted">No profile request is waiting.</p> : null}
      <ul className="mt-4 grid gap-3">
        {requests.map((row) => {
          const notice = profileNotice(row, agentOf(text(row.agent_id)));
          let proposed: Record<string, string> = {};
          try {
            proposed = JSON.parse(text(row.proposed_json)) as Record<string, string>;
          } catch {
            proposed = {};
          }
          return (
            <li key={text(row.pk)} className="rounded-2xl border border-line bg-surface p-4 text-sm">
              <p className="font-display text-2xl">{notice.title}</p>
              <p className="mt-1 text-muted">{notice.body}</p>
              <dl className="mt-3 grid gap-1 md:grid-cols-2">
                {Object.entries(proposed).map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs text-muted">{key}</dt>
                    <dd>{value || "—"}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex gap-3">
                <button type="button" className="text-brass" onClick={() => void decide(row, true)}>Approve</button>
                <button type="button" className="text-red-700" onClick={() => void decide(row, false)}>Reject</button>
              </div>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 font-display text-3xl">Stage updates</h2>
      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
        {stages.length ? stages.map((row) => {
          const notice = stageNotice(row, agentOf(text(row.agent_id)));
          return (
            <li key={text(row.pk)} className="px-4 py-3 text-sm">
              <span className="block">{notice.title}</span>
              <span className="mt-1 block text-muted">{notice.body}</span>
              <span className="mt-1 block text-xs text-muted">{text(row.created_at)}</span>
            </li>
          );
        }) : <li className="px-4 py-3 text-sm text-muted">No stage update has been filed yet.</li>}
      </ul>
    </section>
  );
}
