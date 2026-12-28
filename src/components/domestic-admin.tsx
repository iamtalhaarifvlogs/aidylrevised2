import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AgentRequests } from "@/components/agent-requests";
import { listTable, mutateTable } from "@/lib/crm/gateway.functions";
import { sameCompany, usePoc } from "@/lib/poc-brand";
import type { JsonValue, Row } from "@/lib/crm/schema";
import { sendNewsletter } from "@/lib/newsletter-send.functions";
import { cn } from "@/lib/utils";

type View = "home" | "live" | "agents" | "newsletters" | "leads" | "requests";
type LeadType = "buyer" | "financing_saas";

const PAGE = 8;
const SITES = [
  { id: "carshipy-public", name: "Carshipy public site", where: "/go" },
  { id: "premier-auto-plus", name: "Premier Auto Plus", where: "/premier" },
];
const PROVIDERS = ["Carshipy", "Premier Auto Plus", "BetterdealTV", "Associate Logistics USA"];
const STAGES = ["Discovery", "maya_qualification", "rep_handoff", "vehicle_sourcing", "deposit_requested", "deposit_paid"];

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

async function removeItem(table: string, key: Record<string, JsonValue>) {
  await mutateTable({ data: { op: "delete", payload: { TableName: table, Key: key } } });
}

async function logChange(leadId: string, action: string, message: string, details: string, workflow = "domestic-poc-admin") {
  await writeItem("tbl_workflow_logs", {
    lead_id: leadId,
    timestamp: stamp(),
    workflowName: workflow,
    action,
    status: "recorded",
    message,
    details,
    performed_by: "Aether",
  });
}

function siteName(id: string) {
  return SITES.find((site) => site.id === id)?.name ?? (id || "Unnamed site");
}

export function DomesticAdmin() {
  const brand = usePoc();
  const [view, setView] = useState<View>("home");
  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">{brand.label} · signed-in desk</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl md:text-5xl">Admin</h1>
        <Link to={brand.setup} className="text-sm text-brass">Back to the public-site setup</Link>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        The visitor site stays open. This side is behind the same desk login as the rest of the CRM. Aether writes a workflow log whenever something here changes.
      </p>
      {view === "home" ? <Dashboard onOpen={setView} /> : null}
      {view === "live" ? <LiveMaya onBack={() => setView("home")} /> : null}
      {view === "agents" ? <Agents onBack={() => setView("home")} /> : null}
      {view === "newsletters" ? <Newsletters onBack={() => setView("home")} /> : null}
      {view === "leads" ? <Leads onBack={() => setView("home")} /> : null}
      {view === "requests" ? <AgentRequests onBack={() => setView("home")} /> : null}
    </main>
  );
}

function Back({ onBack, label }: { onBack: () => void; label: string }) {
  return (
    <button type="button" onClick={onBack} className="mt-6 text-sm text-brass">{label}</button>
  );
}

function Dashboard({ onOpen }: { onOpen: (view: View) => void }) {
  const brand = usePoc();
  const cards: { id: View; title: string; body: string }[] = [
    { id: "live", title: "Live Maya", body: "Randolph separates each visitor. Aether watches the sites that call Maya, and refreshes every 10 seconds." },
    { id: "agents", title: "Human agents", body: `Names, locations, shifts, and status for ${brand.company}. Add, edit, or remove. Aether logs each change.` },
    { id: "newsletters", title: "Newsletter subscriptions", body: `${brand.newsletter} subscribers. Read, add, edit, delete, or send a letter through the mail function.` },
    { id: "leads", title: "Leads", body: `${brand.company} only. Buyers and financing-partner applications stay in one list, with a type filter.` },
    { id: "requests", title: "Agent requests", body: "Profile changes these agents asked for. Nothing is written to their row until you approve it." },
  ];
  return (
    <ul className="mt-8 grid gap-4 md:grid-cols-2">
      {cards.map((card) => (
        <li key={card.id}>
          <button type="button" onClick={() => onOpen(card.id)} className="h-full w-full rounded-2xl border border-line bg-surface p-5 text-left hover:border-brass">
            <span className="font-display text-3xl">{card.title}</span>
            <span className="mt-2 block text-sm text-muted">{card.body}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function LiveMaya({ onBack }: { onBack: () => void }) {
  const brand = usePoc();
  const sites = brand.id === "international"
    ? [{ id: brand.siteId, name: "Carshipy international", where: "/world" }]
    : SITES;
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const seen = useRef<Map<string, string>>(new Map());
  const primed = useRef(false);

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const items = await read("tbl_maya_sessions");
        if (stop) return;
        const live = items.filter((row) => {
          const tagged = text(row.source_site) || text(row.path) === "callback" || text(row.session_id).startsWith("maya_live_");
          if (!tagged) return false;
          if (brand.id === "international") return text(row.source_site) === brand.siteId;
          return true;
        });
        const bySession = new Map<string, Row>();
        for (const row of live) {
          const id = text(row.session_id);
          const at = text(row.created_at);
          const prev = bySession.get(id);
          if (!prev || at > text(prev.created_at)) bySession.set(id, row);
        }
        if (primed.current) {
          for (const [id, row] of bySession) {
            const mark = `${text(row.created_at)}|${text(row.text)}`;
            if (seen.current.get(id) === mark) continue;
            seen.current.set(id, mark);
            const leadId = text(row.lead_id) || `maya:${id}`;
            try {
              await logChange(
                leadId,
                "maya.live",
                `${siteName(text(row.source_site))} · ${text(row.who) || "visitor"} · ${text(row.text).slice(0, 180)}`,
                JSON.stringify({ session_id: id, source_site: text(row.source_site), intent: text(row.intent), sentiment: text(row.sentiment), status: text(row.status) }),
                brand.workflow,
              );
            } catch {
              /* the card still updates if the log table rejects one write */
            }
          }
        } else {
          for (const [id, row] of bySession) seen.current.set(id, `${text(row.created_at)}|${text(row.text)}`);
          primed.current = true;
        }
        setRows(live);
        setError("");
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Aether could not read the conversations.");
      } finally {
        if (!stop) setLoading(false);
      }
    }
    void pull();
    const timer = window.setInterval(() => void pull(), 10_000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [brand.id, brand.siteId, brand.workflow]);

  const instances = useMemo(() => {
    const groups = new Map<string, Row[]>();
    for (const row of rows) {
      const id = text(row.session_id) || "unknown";
      groups.set(id, [...(groups.get(id) ?? []), row]);
    }
    return [...groups.entries()].map(([id, lines]) => {
      lines.sort((a, b) => text(a.created_at).localeCompare(text(b.created_at)));
      const last = lines[lines.length - 1];
      return { id, site: text(last?.source_site), lines, last };
    }).sort((a, b) => text(b.last?.created_at).localeCompare(text(a.last?.created_at)));
  }, [rows]);

  return (
    <section>
      <Back onBack={onBack} label="Dashboard" />
      <h2 className="mt-4 font-display text-3xl">Live Maya</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">Randolph keeps one card per visitor. Aether checks the conversation table every 10 seconds and writes tbl_workflow_logs when a line changes.</p>
      <ul className="mt-4 grid gap-2 text-sm md:grid-cols-2">
        {sites.map((site) => (
          <li key={site.id} className="rounded-xl border border-line bg-surface px-4 py-3">
            <span className="block">{site.name}</span>
            <span className="text-xs text-muted">{site.where} · orchestrations conversation API</span>
          </li>
        ))}
      </ul>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="mt-4 text-sm text-muted">Aether is reading…</p> : null}
      {!loading && instances.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface px-5 py-8 text-center">
          <span className="mx-auto block size-8 animate-spin rounded-full border-2 border-brass border-t-transparent" />
          <p className="mt-4 text-sm">Aether is on the watch. Any new activity shall be displayed here.</p>
        </div>
      ) : null}
      {instances.length ? (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {instances.map((item) => (
            <li key={item.id} className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs tracking-wide text-brass uppercase">{siteName(item.site)}</p>
              <p className="mt-1 font-display text-2xl">{text(item.last?.contact_name) || "Visitor"}</p>
              <p className="text-xs text-muted">{item.id}</p>
              <p className="mt-2 text-xs text-muted">{text(item.last?.intent) || "—"} · {text(item.last?.sentiment) || "—"} · {text(item.last?.status) || "open"}</p>
              <ul className="mt-3 space-y-2">
                {item.lines.slice(-6).map((line) => (
                  <li key={text(line.created_at)} className="text-sm">
                    <span className="text-xs text-muted">{text(line.who) || "visitor"}</span>
                    <span className="mt-0.5 block">{text(line.text)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Field({ label, value, set }: { label: string; value: string; set: (value: string) => void }) {
  return (
    <label className="text-xs text-muted">{label}
      <input value={value} onChange={(event) => set(event.target.value)} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink" />
    </label>
  );
}

function Agents({ onBack }: { onBack: () => void }) {
  const brand = usePoc();
  const blank = { pk: "", name: "", email: "", password: "", phone: "", company: brand.company, location: "", responsibility: "", timezone: "America/Chicago", shift_start: "09:00", shift_end: "17:00", shift_days: "Mon,Tue,Wed,Thu,Fri", status: "active", role: "desk" };
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState("");

  async function load() {
    const items = await read("tbl_agents");
    setRows(items.filter((row) => sameCompany(row.company, brand.company)));
  }
  useEffect(() => { void load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not read agents")); }, []);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((curr) => ({ ...curr, [key]: value }));
  }

  async function save(event: { preventDefault: () => void }) {
    event.preventDefault();
    const pk = (editing || form.pk || `agent-${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`).trim();
    const item: Record<string, JsonValue> = {
      pk,
      agent_id: pk,
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      phone: form.phone.trim(),
      company: brand.company,
      location: form.location.trim(),
      responsibility: form.responsibility.trim() || form.location.trim(),
      timezone: form.timezone.trim() || "America/Chicago",
      shift_start: form.shift_start.trim(),
      shift_end: form.shift_end.trim(),
      shift_days: form.shift_days.split(",").map((day) => day.trim()).filter(Boolean),
      status: form.status.trim() || "active",
      active: form.status.trim().toLowerCase() !== "inactive",
      role: form.role.trim() || "desk",
    };
    await writeItem("tbl_agents", item);
    await logChange(`agent:${pk}`, editing ? "agent.update" : "agent.create", `${editing ? "Updated" : "Added"} ${form.name || pk}`, form.location, brand.workflow);
    setEditing("");
    setForm(blank);
    await load();
  }

  async function remove(row: Row) {
    const pk = text(row.pk);
    await removeItem("tbl_agents", { pk });
    await logChange(`agent:${pk}`, "agent.delete", `Removed ${text(row.name) || pk}`, text(row.location), brand.workflow);
    await load();
  }

  return (
    <section>
      <Back onBack={onBack} label="Dashboard" />
      <h2 className="mt-4 font-display text-3xl">{brand.company} agents</h2>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <form onSubmit={(event) => void save(event)} className="mt-4 grid gap-3 md:grid-cols-2">
        <Field label="Name" value={form.name} set={(value) => set("name", value)} />
        <Field label="Email" value={form.email} set={(value) => set("email", value)} />
        <Field label="Password" value={form.password} set={(value) => set("password", value)} />
        <Field label="Phone" value={form.phone} set={(value) => set("phone", value)} />
        <Field label="Location" value={form.location} set={(value) => set("location", value)} />
        <Field label="Responsibility" value={form.responsibility} set={(value) => set("responsibility", value)} />
        <Field label="Timezone" value={form.timezone} set={(value) => set("timezone", value)} />
        <Field label="Days" value={form.shift_days} set={(value) => set("shift_days", value)} />
        <Field label="Shift start" value={form.shift_start} set={(value) => set("shift_start", value)} />
        <Field label="Shift end" value={form.shift_end} set={(value) => set("shift_end", value)} />
        <Field label="Status" value={form.status} set={(value) => set("status", value)} />
        <Field label="Role" value={form.role} set={(value) => set("role", value)} />
        <button className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">{editing ? "Save agent" : "Add agent"}</button>
      </form>
      <ul className="mt-6 grid gap-3 md:grid-cols-2">
        {rows.map((row) => (
          <li key={text(row.pk)} className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-display text-2xl">{text(row.name) || text(row.pk)}</p>
            <p className="text-sm text-muted">{text(row.email)} · {text(row.company) || brand.company}</p>
            <p className="text-sm text-muted">{text(row.location) || "No location"}</p>
            <p className="mt-1 text-sm">{text(row.shift_start)}–{text(row.shift_end)} · {text(row.timezone)}</p>
            <p className="text-xs text-muted">{Array.isArray(row.shift_days) ? row.shift_days.join(", ") : text(row.shift_days)}</p>
            <p className="mt-1 text-sm">{text(row.status) || (row.active === false ? "inactive" : "active")}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="text-sm text-brass" onClick={() => {
                setEditing(text(row.pk));
                setForm({
                  pk: text(row.pk),
                  name: text(row.name),
                  email: text(row.email),
                  password: text(row.password),
                  phone: text(row.phone),
                  company: brand.company,
                  location: text(row.location),
                  responsibility: text(row.responsibility),
                  timezone: text(row.timezone) || "America/Chicago",
                  shift_start: text(row.shift_start),
                  shift_end: text(row.shift_end),
                  shift_days: Array.isArray(row.shift_days) ? row.shift_days.map(text).join(",") : text(row.shift_days),
                  status: text(row.status) || "active",
                  role: text(row.role) || "desk",
                });
              }}>Edit</button>
              <button type="button" className="text-sm text-red-700" onClick={() => void remove(row)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Newsletters({ onBack }: { onBack: () => void }) {
  const brand = usePoc();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ pk: "", name: "", email: "", provider: brand.newsletter, status: "Active" });
  const [editing, setEditing] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState("");

  async function load() {
    const items = await read("tbl_newsletter");
    items.sort((a, b) => text(a.name).localeCompare(text(b.name)));
    setRows(items.filter((row) => sameCompany(row.provider, brand.newsletter)));
  }
  useEffect(() => { void load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not read subscriptions")); }, []);

  const filtered = rows.filter((row) => `${text(row.name)} ${text(row.email)} ${text(row.provider)}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE, current * PAGE);

  async function save(event: { preventDefault: () => void }) {
    event.preventDefault();
    const pk = (editing || form.pk || `nl-${Date.now().toString(36)}`).trim();
    await writeItem("tbl_newsletter", { pk, name: form.name.trim(), email: form.email.trim(), provider: form.provider, status: form.status, subscribed_at: new Date().toISOString() });
    await logChange(`newsletter:${pk}`, editing ? "newsletter.update" : "newsletter.create", `${form.name} · ${form.provider} · ${form.status}`, form.email, brand.workflow);
    setEditing("");
    setForm({ pk: "", name: "", email: "", provider: brand.newsletter, status: "Active" });
    await load();
  }

  async function remove(row: Row) {
    const pk = text(row.pk);
    await removeItem("tbl_newsletter", { pk });
    await logChange(`newsletter:${pk}`, "newsletter.delete", `Removed ${text(row.email)}`, text(row.provider), brand.workflow);
    await load();
  }

  async function send(event: { preventDefault: () => void }) {
    event.preventDefault();
    const row = rows.find((item) => text(item.pk) === target);
    if (!row) return;
    const result = await sendNewsletter({ data: { email: text(row.email), name: text(row.name), provider: text(row.provider), subject, message } });
    setNotice(result.ok ? `Sent to ${text(row.email)}.` : `The mail function answered ${result.status}. ${result.body}`);
    await logChange(`newsletter:${target}`, "newsletter.send", `${result.ok ? "Sent" : "Tried to send"} “${subject}” to ${text(row.email)}`, result.body.slice(0, 240), brand.workflow);
  }

  return (
    <section>
      <Back onBack={onBack} label="Dashboard" />
      <h2 className="mt-4 font-display text-3xl">{brand.newsletter} subscriptions</h2>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <form onSubmit={(event) => void save(event)} className="mt-4 grid gap-3 md:grid-cols-2">
        <Field label="Name" value={form.name} set={(value) => setForm({ ...form, name: value })} />
        <Field label="Email" value={form.email} set={(value) => setForm({ ...form, email: value })} />
        <label className="text-xs text-muted">Newsletter
          <select value={form.provider} onChange={(event) => setForm({ ...form, provider: event.target.value })} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
            {PROVIDERS.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">Status
          <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
            <option>Active</option>
            <option>Inactive</option>
          </select>
        </label>
        <button className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">{editing ? "Save subscriber" : "Add subscriber"}</button>
      </form>
      <form onSubmit={(event) => void send(event)} className="mt-6 grid gap-3 rounded-2xl border border-line bg-surface p-4">
        <p className="text-sm">Send a letter. The mail function is Data_binds_vf. If it is not ready, the answer is shown instead of a fake success.</p>
        <label className="text-xs text-muted">Subscriber
          <select value={target} onChange={(event) => setTarget(event.target.value)} className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm text-ink">
            <option value="">Choose</option>
            {rows.map((row) => <option key={text(row.pk)} value={text(row.pk)}>{text(row.name)} · {text(row.email)}</option>)}
          </select>
        </label>
        <Field label="Subject" value={subject} set={setSubject} />
        <label className="text-xs text-muted">Message
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm text-ink" />
        </label>
        <button className="w-fit rounded-full bg-brass px-4 py-2 text-sm text-paper" disabled={!target}>Send</button>
        {notice ? <p className="text-sm">{notice}</p> : null}
      </form>
      <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search name or email" className="mt-4 w-full max-w-md rounded-md border border-line bg-surface px-3 py-2 text-sm" />
      <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
        {visible.map((row) => (
          <li key={text(row.pk)} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span>
              <span className="block">{text(row.name)}</span>
              <span className="text-muted">{text(row.email)} · {text(row.provider)} · {text(row.status)}</span>
            </span>
            <span className="flex gap-3">
              <button type="button" className="text-brass" onClick={() => { setEditing(text(row.pk)); setForm({ pk: text(row.pk), name: text(row.name), email: text(row.email), provider: text(row.provider) || PROVIDERS[0], status: text(row.status) || "Active" }); }}>Edit</button>
              <button type="button" className="text-red-700" onClick={() => void remove(row)}>Delete</button>
            </span>
          </li>
        ))}
      </ul>
      <Pager page={current} pages={pages} setPage={setPage} />
    </section>
  );
}

function Leads({ onBack }: { onBack: () => void }) {
  const brand = usePoc();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [type, setType] = useState<"all" | LeadType>("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState("");
  const blank = { name: "", email: "", phone: "", location: "", preferredVehicle: "", budget: "", downPayment: "", creditStatus: "", stage: "maya_qualification", timeline: "", assignedRep: "", leadType: "buyer" as LeadType };
  const [form, setForm] = useState(blank);

  async function load() {
    const items = await read("tbl_leads");
    setRows(items.filter((row) => sameCompany(row.company, brand.company)));
  }
  useEffect(() => { void load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not read leads")); }, []);

  const filtered = rows.filter((row) => type === "all" || text(row.type) === type);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE, current * PAGE);

  function set(key: keyof typeof blank, value: string) {
    setForm((curr) => ({ ...curr, [key]: value }));
  }

  async function save(event: { preventDefault: () => void }) {
    event.preventDefault();
    const lead_id = editing || `${brand.leadPrefix}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    const item: Record<string, JsonValue> = {
      lead_id,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      location: form.location.trim(),
      preferredVehicle: form.preferredVehicle.trim(),
      budget: form.budget.trim(),
      downPayment: form.downPayment.trim(),
      creditStatus: form.creditStatus.trim(),
      stage: form.stage,
      timeline: form.timeline.trim(),
      assignedRep: form.assignedRep.trim(),
      company: brand.company,
      type: form.leadType,
      createdAt: now,
      lastActivity: now,
      source: brand.id === "international" ? "international-admin" : "domestic-admin",
    };
    await writeItem("tbl_leads", item);
    await logChange(lead_id, editing ? "lead.update" : "lead.create", `${form.name} · ${brand.company} · ${form.leadType}`, form.location, brand.workflow);
    setEditing("");
    setForm(blank);
    await load();
  }

  async function remove(row: Row) {
    const lead_id = text(row.lead_id);
    await removeItem("tbl_leads", { lead_id });
    await logChange(lead_id, "lead.delete", `Removed ${text(row.name)}`, brand.company, brand.workflow);
    await load();
  }

  return (
    <section>
      <Back onBack={onBack} label="Dashboard" />
      <h2 className="mt-4 font-display text-3xl">{brand.company} leads</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">Only rows whose company is {brand.company}. A lead added here keeps that company. Financing partners are type financing_saas.</p>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 flex gap-2">
        {(["all", "buyer", "financing_saas"] as const).map((item) => (
          <button key={item} type="button" onClick={() => { setType(item); setPage(1); }} className={cn("rounded-full px-3 py-1 text-sm", type === item ? "bg-ink text-paper" : "border border-line")}>
            {item === "all" ? "All" : item === "buyer" ? "Buyers" : "Financing SaaS"}
          </button>
        ))}
      </div>
      <form onSubmit={(event) => void save(event)} className="mt-4 grid gap-3 md:grid-cols-2">
        <Field label="Name" value={form.name} set={(value) => set("name", value)} />
        <Field label="Email" value={form.email} set={(value) => set("email", value)} />
        <Field label="Phone" value={form.phone} set={(value) => set("phone", value)} />
        <Field label="Location" value={form.location} set={(value) => set("location", value)} />
        <Field label="Vehicle" value={form.preferredVehicle} set={(value) => set("preferredVehicle", value)} />
        <Field label="Budget" value={form.budget} set={(value) => set("budget", value)} />
        <Field label="Down payment" value={form.downPayment} set={(value) => set("downPayment", value)} />
        <Field label="Credit" value={form.creditStatus} set={(value) => set("creditStatus", value)} />
        <label className="text-xs text-muted">Stage
          <select value={form.stage} onChange={(event) => set("stage", event.target.value)} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
            {STAGES.map((stage) => <option key={stage}>{stage}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">Type
          <select value={form.leadType} onChange={(event) => set("leadType", event.target.value)} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
            <option value="buyer">buyer</option>
            <option value="financing_saas">financing_saas</option>
          </select>
        </label>
        <p className="text-sm text-muted md:col-span-2">Company is locked to {brand.company}.</p>
        <button className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">{editing ? "Save lead" : "Add lead"}</button>
      </form>
      <ul className="mt-6 grid gap-3">
        {visible.map((row) => (
          <li key={text(row.lead_id)} className="rounded-2xl border border-line bg-surface p-4 text-sm">
            <p className="font-display text-2xl">{text(row.name)}</p>
            <p className="text-muted">{text(row.email)} · {text(row.phone)} · {text(row.location)}</p>
            <p className="mt-1">{text(row.preferredVehicle)} · {text(row.budget)} · {text(row.stage)}</p>
            <p className="text-xs text-muted">{text(row.type) || "buyer"} · {brand.company}</p>
            <div className="mt-2 flex gap-3">
              <button type="button" className="text-brass" onClick={() => {
                setEditing(text(row.lead_id));
                setForm({
                  name: text(row.name),
                  email: text(row.email),
                  phone: text(row.phone),
                  location: text(row.location),
                  preferredVehicle: text(row.preferredVehicle),
                  budget: text(row.budget),
                  downPayment: text(row.downPayment),
                  creditStatus: text(row.creditStatus),
                  stage: text(row.stage) || "maya_qualification",
                  timeline: text(row.timeline),
                  assignedRep: text(row.assignedRep),
                  leadType: text(row.type) === "financing_saas" ? "financing_saas" : "buyer",
                });
              }}>Edit</button>
              <button type="button" className="text-red-700" onClick={() => void remove(row)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      <Pager page={current} pages={pages} setPage={setPage} />
    </section>
  );
}

function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (page: number) => void }) {
  if (pages < 2) return null;
  return (
    <div className="mt-4 flex items-center gap-2">
      <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-md border border-line px-3 py-2 text-sm disabled:opacity-40">Previous</button>
      <span className="text-sm text-muted">{page} / {pages}</span>
      <button type="button" disabled={page === pages} onClick={() => setPage(page + 1)} className="rounded-md border border-line px-3 py-2 text-sm disabled:opacity-40">Next</button>
    </div>
  );
}

