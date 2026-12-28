import { emptyPap, papMayaReply } from "@/lib/pap-theme";
import { nowIso, uid } from "@/lib/utils";

/** The only Carshipy data-plane URL. Every write in this module goes here. */
export const UPSTREAM = "https://mbz2lmd7ud.execute-api.us-east-2.amazonaws.com/default/crm_data";

/** Phase 1 server key for RoviTech. Send it as `x-api-key`. Not an AWS secret. */
export const PHASE1_KEY = "edv_phase1_rovi_9c4e";

type Row = Record<string, unknown>;

const EXAMPLES: Row[] = [
  {
    id: "example-camry-2018",
    year: 2018,
    make: "Toyota",
    model: "Camry",
    trim: "SE",
    availability: "example",
    example: true,
    currency: "USD",
    downPaymentExample: 2500,
    note: "Not in stock. A finance request may name it. A lender has not priced it.",
  },
  {
    id: "example-corolla-ng",
    make: "Toyota",
    model: "Corolla",
    availability: "example",
    example: true,
    currency: "NGN",
    priceExample: "27500000",
    destination: "Lagos",
    note: "Cash example, shipping estimate included. Not reserved and not payable from this API.",
  },
  {
    id: "example-camry-ng",
    make: "Toyota",
    model: "Camry",
    availability: "example",
    example: true,
    currency: "NGN",
    priceExample: "39500000",
    destination: "Lagos",
    note: "Cash example, shipping estimate included. Not reserved and not payable from this API.",
  },
];

export function cors(response: Response) {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, x-api-key");
  return new Response(response.body, { status: response.status, headers });
}

export function json(status: number, body: unknown) {
  return cors(Response.json(body, { status }));
}

function authorized(request: Request) {
  return request.headers.get("x-api-key") === PHASE1_KEY;
}

async function scan(table: string): Promise<Row[]> {
  const res = await fetch(`${UPSTREAM}?TableName=${encodeURIComponent(table)}`, { headers: { Accept: "application/json" } });
  const text = await res.text();
  if (!res.ok) throw new Error(text.slice(0, 300) || `Upstream ${res.status}`);
  const parsed = JSON.parse(text) as { Items?: Row[] };
  return Array.isArray(parsed.Items) ? parsed.Items : [];
}

async function putItem(table: string, item: Row) {
  const res = await fetch(UPSTREAM, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ TableName: table, Item: item }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(text.slice(0, 400) || `Upstream ${res.status}`);
  return text;
}

async function audit(leadId: string, action: string, message: string, details: Row) {
  await putItem("tbl_workflow_logs", {
    lead_id: leadId,
    timestamp: nowIso(),
    workflowName: action.startsWith("maya") ? "maya-session" : "phase1-api",
    action,
    status: "success",
    message,
    details: JSON.stringify(details),
    performed_by: "phase1-api",
  });
}

function str(body: Row, key: string) {
  return typeof body[key] === "string" ? body[key].trim() : "";
}

function requireFields(body: Row, fields: string[]) {
  const missing = fields.filter((field) => !str(body, field));
  return missing;
}

async function findRecentDuplicate(email: string, kind: string) {
  const rows = await scan("tbl_leads");
  const needle = email.toLowerCase();
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return rows.find((row) => {
    if (String(row.email ?? "").toLowerCase() !== needle) return false;
    const timeline = String(row.timeline ?? "");
    if (!timeline.startsWith(kind)) return false;
    const at = Date.parse(String(row.createdAt ?? ""));
    return Number.isFinite(at) && at >= cutoff;
  });
}

async function writeLead(input: {
  kind: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  vehicle: string;
  budget?: string;
  downPayment?: string;
  creditStatus?: string;
  statuses: string;
  note?: string;
}) {
  const existing = await findRecentDuplicate(input.email, input.kind);
  if (existing) {
    return { duplicate: true as const, leadId: String(existing.lead_id ?? "") };
  }
  const leadId = uid("lead");
  const item: Row = {
    lead_id: leadId,
    name: input.name,
    email: input.email,
    phone: input.phone,
    location: input.location,
    preferredVehicle: input.vehicle,
    stage: "Discovery",
    statuses: input.statuses.split(",").map((part) => part.trim()).filter(Boolean),
    timeline: input.note ? `${input.kind} — ${input.note}` : input.kind,
    createdAt: nowIso(),
    lastActivity: nowIso(),
  };
  if (input.budget) item.budget = input.budget;
  if (input.downPayment) item.downPayment = input.downPayment;
  if (input.creditStatus) item.creditStatus = input.creditStatus;
  await putItem("tbl_leads", item);
  await audit(leadId, "lead.created", `${input.kind} received`, { kind: input.kind, leadId });
  return { duplicate: false as const, leadId };
}

function leadView(row: Row) {
  return {
    id: row.lead_id ?? null,
    name: row.name ?? null,
    email: row.email ?? null,
    phone: row.phone ?? null,
    location: row.location ?? null,
    vehicle: row.preferredVehicle ?? null,
    budget: row.budget ?? null,
    downPayment: row.downPayment ?? null,
    creditStatus: row.creditStatus ?? null,
    stage: row.stage ?? null,
    statuses: row.statuses ?? [],
    timeline: row.timeline ?? null,
    assignedRep: row.assignedRep ?? null,
    createdAt: row.createdAt ?? null,
    lastActivity: row.lastActivity ?? null,
  };
}

async function vehicles() {
  const [shipments, logistics] = await Promise.all([scan("tbl_shipment"), scan("tbl_logistics")]);
  const referenced = new Map<string, Row>();
  for (const row of [...shipments, ...logistics]) {
    const id = String(row.vehicle_id ?? "").trim();
    if (!id || referenced.has(id)) continue;
    referenced.set(id, {
      id,
      availability: "referenced",
      example: false,
      note: "This id is on a shipment or logistics row. It is not a stock listing and it has no public price.",
    });
  }
  return [...EXAMPLES, ...referenced.values()];
}

type SessionTurn = { at: string; who: "customer" | "maya" | "human"; text: string; topic: string; status: "open" | "handed_over" };

async function sessionTurns(sessionId: string): Promise<SessionTurn[]> {
  const rows = await scan("tbl_workflow_logs");
  return rows
    .filter((row) => row.lead_id === sessionId && row.workflowName === "maya-session")
    .map((row) => {
      let details: Row = {};
      try {
        details = JSON.parse(String(row.details ?? "{}")) as Row;
      } catch {
        details = {};
      }
      return {
        at: String(row.timestamp ?? ""),
        who: (details.who as SessionTurn["who"]) || "maya",
        text: String(row.message ?? ""),
        topic: String(details.topic ?? ""),
        status: details.status === "handed_over" ? "handed_over" as const : "open" as const,
      };
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}

async function pushTurn(sessionId: string, turn: SessionTurn) {
  await putItem("tbl_workflow_logs", {
    lead_id: sessionId,
    timestamp: turn.at,
    workflowName: "maya-session",
    action: turn.status === "handed_over" ? "maya.handover" : "maya.message",
    status: turn.status,
    message: turn.text,
    details: JSON.stringify({ who: turn.who, topic: turn.topic, status: turn.status }),
    performed_by: turn.who,
  });
}

export async function handlePhase1(request: Request, method: string, splat: string) {
  if (method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  if (!authorized(request)) return json(401, { error: "unauthorized", message: "Send header x-api-key." });

  const path = splat.replace(/^\/+|\/+$/g, "");
  const url = new URL(request.url);
  let body: Row = {};
  if (method === "POST") {
    try {
      body = (await request.json()) as Row;
    } catch {
      return json(400, { error: "invalid_json", message: "Body must be JSON." });
    }
  }

  try {
    if (method === "POST" && path === "demo-requests") {
      const missing = requireFields(body, ["name", "email", "phone", "location"]);
      if (missing.length) return json(400, { error: "validation", message: "Name, email, phone, and location are required.", fields: missing });
      const saved = await writeLead({
        kind: "demo",
        name: str(body, "name"),
        email: str(body, "email"),
        phone: str(body, "phone"),
        location: str(body, "location"),
        vehicle: str(body, "dealership") || "Platform demo",
        statuses: "new lead, domestic poc",
        note: str(body, "note"),
      });
      return json(saved.duplicate ? 200 : 201, {
        id: saved.leadId,
        kind: "demo",
        status: saved.duplicate ? "duplicate" : "received",
        leadId: saved.leadId,
        upstream: UPSTREAM,
      });
    }

    if (method === "GET" && path === "vehicles") {
      const all = await vehicles();
      const availability = url.searchParams.get("availability");
      const items = availability ? all.filter((item) => item.availability === availability) : all;
      return json(200, { items, count: items.length, upstream: UPSTREAM });
    }

    if (method === "GET" && path.startsWith("vehicles/")) {
      const id = decodeURIComponent(path.slice("vehicles/".length));
      const found = (await vehicles()).find((item) => item.id === id);
      if (!found) return json(404, { error: "not_found", message: "No vehicle with that id." });
      return json(200, found);
    }

    if (method === "POST" && path === "finance-requests") {
      const missing = requireFields(body, ["name", "email", "phone", "zip", "make", "model"]);
      if (missing.length || body.consent !== true) {
        return json(400, {
          error: "validation",
          message: "Name, email, phone, ZIP, make, model, and consent are required. Consent must be true.",
          fields: missing,
        });
      }
      const vehicle = `${str(body, "yearFrom") || "any"}–${str(body, "yearTo") || "any"} ${str(body, "make")} ${str(body, "model")}`.trim();
      const saved = await writeLead({
        kind: "finance",
        name: str(body, "name"),
        email: str(body, "email"),
        phone: str(body, "phone"),
        location: `ZIP ${str(body, "zip")}`,
        vehicle,
        budget: str(body, "monthly") ? `${str(body, "monthly")} / month` : "",
        downPayment: str(body, "downPayment"),
        creditStatus: str(body, "creditEstimate") ? `Self-reported: ${str(body, "creditEstimate")}` : "",
        statuses: "new lead, premier auto plus",
        note: [
          str(body, "residence") && `Residence ${str(body, "residence")}.`,
          str(body, "employment") && `Employment ${str(body, "employment")}.`,
          str(body, "notes"),
          "No credit pull. No lender contacted.",
        ].filter(Boolean).join(" "),
      });
      return json(saved.duplicate ? 200 : 201, {
        id: saved.leadId,
        kind: "finance",
        status: saved.duplicate ? "duplicate" : "received",
        leadId: saved.leadId,
        creditPull: false,
        lenderContacted: false,
        upstream: UPSTREAM,
      });
    }

    if (method === "POST" && path === "cash-purchases") {
      const missing = requireFields(body, ["name", "email", "phone", "vehicle", "city"]);
      if (missing.length) return json(400, { error: "validation", message: "Name, email, phone, vehicle, and city are required.", fields: missing });
      const saved = await writeLead({
        kind: "nigeria",
        name: str(body, "name"),
        email: str(body, "email"),
        phone: str(body, "phone"),
        location: `${str(body, "city")}, Nigeria`,
        vehicle: str(body, "vehicle"),
        statuses: "new lead, premier auto plus",
        note: `Cash inquiry. Currency ${str(body, "currency") || "NGN"}. ${str(body, "note")}`.trim(),
      });
      return json(saved.duplicate ? 200 : 201, {
        id: saved.leadId,
        kind: "cash",
        status: saved.duplicate ? "duplicate" : "received",
        leadId: saved.leadId,
        paymentTaken: false,
        upstream: UPSTREAM,
      });
    }

    if (method === "POST" && path === "leads") {
      const missing = requireFields(body, ["name", "email", "phone", "location", "vehicle"]);
      if (missing.length) return json(400, { error: "validation", message: "Name, email, phone, location, and vehicle are required.", fields: missing });
      const saved = await writeLead({
        kind: str(body, "source") || "lead",
        name: str(body, "name"),
        email: str(body, "email"),
        phone: str(body, "phone"),
        location: str(body, "location"),
        vehicle: str(body, "vehicle"),
        budget: str(body, "budget"),
        downPayment: str(body, "downPayment"),
        statuses: "new lead",
        note: str(body, "note"),
      });
      return json(saved.duplicate ? 200 : 201, {
        id: saved.leadId,
        kind: "lead",
        status: saved.duplicate ? "duplicate" : "received",
        leadId: saved.leadId,
        upstream: UPSTREAM,
      });
    }

    if (method === "GET" && path === "leads") {
      const email = (url.searchParams.get("email") ?? "").trim().toLowerCase();
      if (!email) return json(400, { error: "validation", message: "Pass email as a query parameter. A full lead dump is not offered." });
      const rows = (await scan("tbl_leads")).filter((row) => String(row.email ?? "").toLowerCase() === email);
      return json(200, { items: rows.map(leadView), count: rows.length });
    }

    if (method === "GET" && path.startsWith("leads/")) {
      const id = decodeURIComponent(path.slice("leads/".length));
      const row = (await scan("tbl_leads")).find((item) => item.lead_id === id);
      if (!row) return json(404, { error: "not_found", message: "No lead with that id." });
      return json(200, leadView(row));
    }

    if (method === "POST" && path === "maya/sessions") {
      const sessionId = uid("ses");
      const at = nowIso();
      await pushTurn(sessionId, {
        at,
        who: "maya",
        text: "Hi, this is Maya at Premier Auto Plus. What can I help you with?",
        topic: "",
        status: "open",
      });
      return json(201, {
        sessionId,
        status: "open",
        handledBy: "maya",
        messages: [{ at, who: "maya", text: "Hi, this is Maya at Premier Auto Plus. What can I help you with?" }],
      });
    }

    const messageMatch = path.match(/^maya\/sessions\/([^/]+)\/messages$/);
    if (method === "POST" && messageMatch) {
      const sessionId = decodeURIComponent(messageMatch[1]);
      const text = str(body, "text");
      if (!text) return json(400, { error: "validation", message: "text is required.", fields: ["text"] });
      const turns = await sessionTurns(sessionId);
      if (!turns.length) return json(404, { error: "not_found", message: "No session with that id." });
      const status = turns[turns.length - 1]?.status ?? "open";
      const at = nowIso();
      if (status === "handed_over") {
        await pushTurn(sessionId, { at, who: "customer", text, topic: "", status: "handed_over" });
        const replyAt = nowIso();
        const reply = "A person at the store has this conversation now. Maya is not answering further messages on it.";
        await pushTurn(sessionId, { at: replyAt, who: "human", text: reply, topic: "", status: "handed_over" });
        return json(200, { sessionId, status: "handed_over", handledBy: "human", reply });
      }
      const topic = [...turns].reverse().find((turn) => turn.topic)?.topic ?? "";
      const reply = papMayaReply(text, emptyPap(), topic);
      await pushTurn(sessionId, { at, who: "customer", text, topic: reply.topic, status: "open" });
      const replyAt = nowIso();
      await pushTurn(sessionId, { at: replyAt, who: "maya", text: reply.text, topic: reply.topic, status: "open" });
      return json(200, { sessionId, status: "open", handledBy: "maya", reply: reply.text, topic: reply.topic });
    }

    const handoverMatch = path.match(/^maya\/sessions\/([^/]+)\/handover$/);
    if (method === "POST" && handoverMatch) {
      const sessionId = decodeURIComponent(handoverMatch[1]);
      const turns = await sessionTurns(sessionId);
      if (!turns.length) return json(404, { error: "not_found", message: "No session with that id." });
      const at = nowIso();
      const reason = str(body, "reason") || "Customer asked for a person.";
      await pushTurn(sessionId, { at, who: "human", text: reason, topic: "", status: "handed_over" });
      return json(200, { sessionId, status: "handed_over", handledBy: "human", leadId: str(body, "leadId") || null });
    }

    const sessionMatch = path.match(/^maya\/sessions\/([^/]+)$/);
    if (method === "GET" && sessionMatch) {
      const sessionId = decodeURIComponent(sessionMatch[1]);
      const turns = await sessionTurns(sessionId);
      if (!turns.length) return json(404, { error: "not_found", message: "No session with that id." });
      const status = turns[turns.length - 1]?.status ?? "open";
      return json(200, {
        sessionId,
        status,
        handledBy: status === "handed_over" ? "human" : "maya",
        messages: turns.map((turn) => ({ at: turn.at, who: turn.who, text: turn.text })),
      });
    }

    if (method === "GET" && path === "maya/health") {
      let upstream = "down";
      try {
        await scan("tbl_ports");
        upstream = "ok";
      } catch {
        upstream = "down";
      }
      return json(200, {
        agent: "maya",
        operational: upstream === "ok" ? "up" : "degraded",
        chat: "in-house",
        conversationStatus: "see GET /api/v1/maya/sessions/{sessionId}",
        upstream,
      });
    }

    if (method === "GET" && path === "maya/events") {
      const since = url.searchParams.get("since") ?? "";
      const rows = await scan("tbl_workflow_logs");
      const events = rows
        .filter((row) => row.workflowName === "phase1-api" || row.workflowName === "maya-session")
        .filter((row) => !since || String(row.timestamp ?? "") > since)
        .map((row) => ({
          id: `${row.lead_id}:${row.timestamp}`,
          at: row.timestamp ?? null,
          type: row.action ?? null,
          leadId: String(row.lead_id ?? "").startsWith("ses-") ? null : row.lead_id ?? null,
          sessionId: String(row.lead_id ?? "").startsWith("ses-") ? row.lead_id : null,
          message: row.message ?? null,
        }))
        .sort((a, b) => String(a.at).localeCompare(String(b.at)));
      return json(200, { events, delivery: "poll", webhook: false });
    }

    return json(404, { error: "not_found", message: "No Phase 1 route at that path.", path });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upstream failed";
    return json(502, { error: "upstream", message, upstream: UPSTREAM });
  }
}

export function phase1Catalog() {
  return {
    upstream: UPSTREAM,
    authentication: "Header x-api-key",
    endpoints: [
      { method: "POST", path: "/api/v1/demo-requests" },
      { method: "GET", path: "/api/v1/vehicles" },
      { method: "GET", path: "/api/v1/vehicles/{id}" },
      { method: "POST", path: "/api/v1/finance-requests" },
      { method: "POST", path: "/api/v1/cash-purchases" },
      { method: "POST", path: "/api/v1/leads" },
      { method: "GET", path: "/api/v1/leads?email=" },
      { method: "GET", path: "/api/v1/leads/{id}" },
      { method: "POST", path: "/api/v1/maya/sessions" },
      { method: "POST", path: "/api/v1/maya/sessions/{sessionId}/messages" },
      { method: "POST", path: "/api/v1/maya/sessions/{sessionId}/handover" },
      { method: "GET", path: "/api/v1/maya/sessions/{sessionId}" },
      { method: "GET", path: "/api/v1/maya/health" },
      { method: "GET", path: "/api/v1/maya/events?since=" },
    ],
  };
}
