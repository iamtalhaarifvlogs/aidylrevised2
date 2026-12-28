import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { agentByPk, agentSignIn } from "@/lib/agent-desk.functions";
import { listTable, mutateTable } from "@/lib/crm/gateway.functions";
import type { JsonValue, Row } from "@/lib/crm/schema";
import { stageNotice, profileNotice } from "@/lib/agent-notices";
import { sameCompany, usePoc } from "@/lib/poc-brand";
import { cn } from "@/lib/utils";

const STATUSES = ["Pending", "Active", "Deposit paid", "Did not proceed"] as const;

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function stamp() {
  return `${new Date().toISOString()}#${Math.random().toString(36).slice(2, 6)}`;
}

async function writeItem(table: string, item: Record<string, JsonValue>) {
  await mutateTable({ data: { op: "create", payload: { TableName: table, Item: item } } });
}

function stageFor(status: string) {
  if (status === "Pending") return { stage: "rep_handoff", task_status: "pending" };
  if (status === "Active") return { stage: "vehicle_sourcing", task_status: "active" };
  if (status === "Deposit paid") return { stage: "deposit_paid", task_status: "done" };
  return { stage: "Discovery", task_status: "done" };
}

function mine(leads: Row[], agent: Row, company: string) {
  const pk = text(agent.pk);
  const name = text(agent.name);
  return leads.filter((row) => sameCompany(row.company, company) && (text(row.assignedRep) === pk || (name && text(row.assignedName) === name)));
}

function bucket(row: Row) {
  const task = text(row.task_status);
  if (task === "pending" || task === "active" || task === "done") return task;
  if (text(row.stage) === "rep_handoff") return "pending";
  if (text(row.stage) === "deposit_paid") return "done";
  return "active";
}

export function AgentDesk() {
  const brand = usePoc();
  const [agent, setAgent] = useState<Row | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const pk = window.sessionStorage.getItem(brand.sessionKey) ?? "";
    if (!pk) {
      setReady(true);
      return;
    }
    void agentByPk({ data: { pk } })
      .then((res) => {
        if (!sameCompany(res.agent.company, brand.company)) {
          window.sessionStorage.removeItem(brand.sessionKey);
          return;
        }
        setAgent(res.agent);
      })
      .catch(() => window.sessionStorage.removeItem(brand.sessionKey))
      .finally(() => setReady(true));
  }, [brand.company, brand.sessionKey]);

  if (!ready) return <main className="px-4 py-8 md:px-8"><p className="text-sm text-muted">Opening the desk…</p></main>;
  if (!agent) return <SignIn onIn={setAgent} />;
  return <Desk agent={agent} onOut={() => { window.sessionStorage.removeItem(brand.sessionKey); setAgent(null); }} onAgent={setAgent} />;
}

function SignIn({ onIn }: { onIn: (agent: Row) => void }) {
  const brand = usePoc();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: { preventDefault: () => void }) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await agentSignIn({ data: { email, password } });
      if (!sameCompany(res.agent.company, brand.company)) {
        setError(`This desk is only for ${brand.company} agents.`);
        return;
      }
      window.sessionStorage.setItem(brand.sessionKey, text(res.agent.pk));
      onIn(res.agent);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">{brand.label} · {brand.company}</p>
      <h1 className="mt-2 font-display text-4xl md:text-5xl">Agents</h1>
      <p className="mt-3 max-w-xl text-sm text-muted">This desk is for a {brand.company} human agent. It is separate from Admin. Sign in with the email and password stored on your agent row.</p>
      <form onSubmit={(event) => void submit(event)} className="mt-6 grid max-w-md gap-3">
        <label className="text-sm">Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <label className="text-sm">Password
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button disabled={busy} className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">{busy ? "Checking…" : "Sign in"}</button>
      </form>
      <Link to={brand.setup} className="mt-6 inline-block text-sm text-brass">Back to {brand.label}</Link>
    </main>
  );
}

function Desk({ agent, onOut, onAgent }: { agent: Row; onOut: () => void; onAgent: (agent: Row) => void }) {
  const brand = usePoc();
  const [tab, setTab] = useState<"overview" | "leads" | "tasks" | "results" | "profile">("overview");
  const [leads, setLeads] = useState<Row[]>([]);
  const [updates, setUpdates] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Row | null>(null);

  async function load() {
    const [leadRes, updateRes] = await Promise.all([
      listTable({ data: { table: "tbl_leads" } }),
      listTable({ data: { table: "tbl_agent_updates" } }),
    ]);
    setLeads(leadRes.items);
    setUpdates(updateRes.items);
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not read this desk."));
  }, []);

  const rows = useMemo(() => mine(leads, agent, brand.company), [leads, agent, brand.company]);
  const pending = rows.filter((row) => bucket(row) === "pending");
  const active = rows.filter((row) => bucket(row) === "active");
  const done = rows.filter((row) => bucket(row) === "done");
  const rate = rows.length ? Math.round((done.length / rows.length) * 100) : 0;

  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">{brand.label} · agent desk</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl md:text-5xl">{text(agent.name)}</h1>
        <button type="button" onClick={onOut} className="text-sm text-brass">Sign out</button>
      </div>
      <p className="mt-2 text-sm text-muted">{text(agent.location)} · {text(agent.responsibility) || brand.company}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {([
          ["overview", "Overview"],
          ["leads", "Active leads"],
          ["tasks", "Pending tasks"],
          ["results", "Results"],
          ["profile", "Profile"],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => { setTab(id); setOpen(null); }} className={cn("rounded-full px-3 py-1 text-sm", tab === id ? "bg-ink text-paper" : "border border-line")}>{label}</button>
        ))}
      </div>
      <Link to={brand.setup} className="mt-4 inline-block text-sm text-brass">Back to {brand.label}</Link>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}

      {tab === "overview" ? (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Handed over" value={String(rows.length)} />
          <Stat label="Pending tasks" value={String(pending.length)} />
          <Stat label="Active leads" value={String(active.length)} />
          <Stat label="Results closed" value={`${done.length} · ${rate}%`} />
        </ul>
      ) : null}
      {tab === "leads" ? <LeadList rows={active} empty="No active leads." onOpen={setOpen} /> : null}
      {tab === "tasks" ? <LeadList rows={pending} empty="No pending tasks." onOpen={setOpen} /> : null}
      {tab === "results" ? <LeadList rows={done} empty="No closed results yet." onOpen={setOpen} /> : null}
      {tab === "profile" ? <Profile agent={agent} updates={updates} onAgent={onAgent} /> : null}
      {open ? <LeadDetail lead={open} agent={agent} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); void load(); }} /> : null}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <li className="rounded-2xl border border-line bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl">{value}</p>
    </li>
  );
}

function LeadList({ rows, empty, onOpen }: { rows: Row[]; empty: string; onOpen: (row: Row) => void }) {
  if (!rows.length) return <p className="mt-6 text-sm text-muted">{empty}</p>;
  return (
    <ul className="mt-6 grid gap-3">
      {rows.map((row) => (
        <li key={text(row.lead_id)}>
          <button type="button" onClick={() => onOpen(row)} className="w-full rounded-2xl border border-line bg-surface p-4 text-left">
            <span className="font-display text-2xl">{text(row.name)}</span>
            <span className="mt-1 block text-sm text-muted">{text(row.location)} · {text(row.preferredVehicle)} · {text(row.budget)}</span>
            <span className="mt-1 block text-sm">{text(row.task) || text(row.stage)} · {bucket(row)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function LeadDetail({ lead, agent, onClose, onSaved }: { lead: Row; agent: Row; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("Active");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(event: { preventDefault: () => void }) {
    event.preventDefault();
    if (!note.trim()) {
      setError("Write what changed.");
      return;
    }
    setBusy(true);
    setError("");
    const mapped = stageFor(status);
    const now = new Date().toISOString();
    const pk = `upd-${Date.now().toString(36)}`;
    try {
      await writeItem("tbl_agent_updates", {
        pk,
        agent_id: text(agent.pk),
        agent_name: text(agent.name),
        lead_id: text(lead.lead_id),
        lead_name: text(lead.name),
        kind: "lead_update",
        note: note.trim(),
        agent_status: status,
        stage: mapped.stage,
        previous_stage: text(lead.stage),
        task_status: mapped.task_status,
        status: "applied",
        created_at: now,
        processed_by: "Aether",
      });
      await mutateTable({
        data: {
          op: "update",
          payload: {
            TableName: "tbl_leads",
            Key: { lead_id: text(lead.lead_id) },
            UpdateExpression: "SET stage = :stage, task_status = :task_status, agent_status = :agent_status, lastActivity = :now, task = :task",
            ExpressionAttributeValues: {
              ":stage": mapped.stage,
              ":task_status": mapped.task_status,
              ":agent_status": status,
              ":now": now,
              ":task": note.trim(),
            },
          },
        },
      });
      const spoken = stageNotice({
        agent_name: text(agent.name),
        lead_name: text(lead.name),
        lead_id: text(lead.lead_id),
        agent_status: status,
        previous_stage: text(lead.stage),
        note: note.trim(),
      }, agent);
      await writeItem("tbl_workflow_logs", {
        lead_id: text(lead.lead_id),
        timestamp: stamp(),
        workflowName: "domestic-agent-desk",
        action: "maya.agent_notice",
        status: "recorded",
        message: spoken.body,
        details: pk,
        performed_by: "Maya",
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Aether could not file that update.");
      setBusy(false);
    }
  }

  const fields = ["email", "phone", "location", "preferredVehicle", "budget", "downPayment", "creditStatus", "stage", "type", "company", "task", "task_status", "timeline"];
  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-3xl">{text(lead.name)}</h2>
        <button type="button" onClick={onClose} className="text-sm text-brass">Close</button>
      </div>
      <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
        {fields.map((key) => (
          <div key={key}>
            <dt className="text-xs text-muted">{key}</dt>
            <dd>{text(lead[key]) || "—"}</dd>
          </div>
        ))}
      </dl>
      <form onSubmit={(event) => void send(event)} className="mt-4 grid gap-3">
        <p className="text-sm">Aether files this on tbl_agent_updates, updates the lead, then Maya tells the admin.</p>
        <label className="text-xs text-muted">Status
          <select value={status} onChange={(event) => setStatus(event.target.value as (typeof STATUSES)[number])} className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm text-ink">
            {STATUSES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">Update
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm text-ink" />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button disabled={busy} className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">{busy ? "Filing…" : "Send update"}</button>
      </form>
    </section>
  );
}

function Profile({ agent, updates, onAgent }: { agent: Row; updates: Row[]; onAgent: (agent: Row) => void }) {
  const pending = updates.filter((row) => text(row.kind) === "profile_request" && text(row.agent_id) === text(agent.pk) && text(row.status) === "pending");
  const hidden = new Set(["pk", "agent_id"]);
  const [form, setForm] = useState({
    name: text(agent.name),
    email: text(agent.email),
    password: text(agent.password),
    phone: text(agent.phone),
    location: text(agent.location),
    responsibility: text(agent.responsibility),
    timezone: text(agent.timezone),
    shift_start: text(agent.shift_start),
    shift_end: text(agent.shift_end),
    shift_days: Array.isArray(agent.shift_days) ? agent.shift_days.map(text).join(",") : text(agent.shift_days),
  });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function request(event: { preventDefault: () => void }) {
    event.preventDefault();
    setError("");
    try {
      const pk = `req-${Date.now().toString(36)}`;
      const row = {
        pk,
        agent_id: text(agent.pk),
        agent_name: text(agent.name),
        kind: "profile_request",
        status: "pending",
        note: "Profile change requested",
        proposed_json: JSON.stringify(form),
        created_at: new Date().toISOString(),
        processed_by: "Aether",
      };
      await writeItem("tbl_agent_updates", row);
      const spoken = profileNotice(row, agent);
      await writeItem("tbl_workflow_logs", {
        lead_id: `agent:${text(agent.pk)}`,
        timestamp: stamp(),
        workflowName: "domestic-agent-desk",
        action: "maya.profile_request",
        status: "pending",
        message: spoken.body,
        details: pk,
        performed_by: "Maya",
      });
      setNotice("Requested. The profile stays as it is until an admin approves it. It is waiting under Agent requests.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not file the request.");
    }
  }

  return (
    <section className="mt-6">
      <h2 className="font-display text-3xl">Profile</h2>
      {pending.length ? <p className="mt-2 text-sm text-brass">{pending.length} change{pending.length === 1 ? "" : "s"} waiting for admin approval. Nothing below has been written yet.</p> : null}
      <dl className="mt-4 grid gap-2 text-sm md:grid-cols-2">
        {Object.keys(agent).filter((key) => !hidden.has(key)).sort().map((key) => (
          <div key={key} className="rounded-xl border border-line bg-surface px-3 py-2">
            <dt className="text-xs text-muted">{key}</dt>
            <dd>{Array.isArray(agent[key]) ? (agent[key] as JsonValue[]).map(text).join(", ") : text(agent[key]) || "—"}</dd>
          </div>
        ))}
      </dl>
      <form onSubmit={(event) => void request(event)} className="mt-6 grid gap-3 md:grid-cols-2">
        <p className="text-sm md:col-span-2">Ask for a change. Aether stores the request. Admin approval is what updates the database and this profile.</p>
        {(Object.keys(form) as (keyof typeof form)[]).map((key) => (
          <label key={key} className="text-xs text-muted">{key}
            <input value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" />
          </label>
        ))}
        {error ? <p className="text-sm text-red-700 md:col-span-2">{error}</p> : null}
        {notice ? <p className="text-sm md:col-span-2">{notice}</p> : null}
        <button className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">Request update</button>
      </form>
      <Reload agent={agent} onAgent={onAgent} />
    </section>
  );
}

function Reload({ agent, onAgent }: { agent: Row; onAgent: (agent: Row) => void }) {
  const [error, setError] = useState("");
  return (
    <button
      type="button"
      className="mt-4 text-sm text-brass"
      onClick={() => {
        void agentByPk({ data: { pk: text(agent.pk) } })
          .then((res) => onAgent(res.agent))
          .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not refresh."));
      }}
    >
      Refresh profile from the database
      {error ? <span className="mt-1 block text-red-700">{error}</span> : null}
    </button>
  );
}
