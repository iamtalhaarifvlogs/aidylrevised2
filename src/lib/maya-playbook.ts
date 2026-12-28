import { listTable, mutateTable } from "@/lib/crm/gateway.functions";
import type { JsonValue, Row } from "@/lib/crm/schema";

export const PLAY_LEAD = "agent-maya";
export const PLAY_PREFIX = "pap-play-";

export const PLAY_CATEGORIES = ["sentiment", "handover", "negotiation", "callback", "guardrail"] as const;
export type PlayCategory = (typeof PLAY_CATEGORIES)[number];

export type PlayRule = {
  id: string;
  lead_id: string;
  context_type: string;
  category: PlayCategory;
  title: string;
  trigger: string;
  strategy: string;
  body: string;
  createdAt: string;
};

export const PLAY_SEED: Omit<PlayRule, "lead_id" | "context_type" | "createdAt">[] = [
  {
    id: "sentiment-confused",
    category: "sentiment",
    title: "Confused about the rate",
    trigger: "confused, rate_gap",
    strategy: "Split the two numbers. Do not explain the whole contract in one breath.",
    body: "Those are two different numbers. Ask them to put the buy rate and the rate on the contract side by side. If they will not show both, do not sign the higher one.",
  },
  {
    id: "sentiment-frustrated",
    category: "sentiment",
    title: "Frustrated visitor",
    trigger: "frustrated, angry",
    strategy: "Slow down, name what went wrong, and offer a person. Do not keep selling.",
    body: "That is a fair reason to be annoyed. I can stay with you, or I can have someone from Premier Auto Plus call you. If you want a person, I only need your name, email, and phone.",
  },
  {
    id: "sentiment-anxious",
    category: "sentiment",
    title: "Worried about credit",
    trigger: "anxious, credit_worry",
    strategy: "Say what a pre-qualification is and what it is not. Never call it an approval.",
    body: "A pre-qualification on this page does not pull a hard inquiry and it is not an approval. The lender still decides. I can walk you to that step, or stop here.",
  },
  {
    id: "sentiment-ready",
    category: "sentiment",
    title: "Ready to move",
    trigger: "ready, purchase_intent",
    strategy: "Take the vehicle and the contact. Do not invent a payment.",
    body: "Tell me the vehicle you want and a way to reach you. I will not quote a monthly payment from this chat. The lender’s decision is the one that counts.",
  },
  {
    id: "handover-person",
    category: "handover",
    title: "They asked for a person",
    trigger: "talk_to_agent, human_handoff",
    strategy: "Collect name, email, and phone. Do not create a lead until a person has spoken with them.",
    body: "I can have someone from Premier Auto Plus call you. What name, email, and phone should they use? I will not open a lead until they have actually spoken with you.",
  },
  {
    id: "handover-outcome",
    category: "handover",
    title: "After the person calls",
    trigger: "human_outcome",
    strategy: "Proceed writes the lead. Stop leaves them as a contact. Maya tells the admin either way.",
    body: "If they want to continue, the lead is opened under Premier Auto Plus and the admin is told. If they do not, it stays a contact and the deal is not pushed.",
  },
  {
    id: "negotiation-writing",
    category: "negotiation",
    title: "Writing beats a spoken rate",
    trigger: "rate_gap, negotiation",
    strategy: "Do not accept a rate that was only said out loud.",
    body: "A rate that was only spoken is not the rate. Ask for it in writing, next to the contract rate, before anyone signs.",
  },
  {
    id: "negotiation-buybox",
    category: "negotiation",
    title: "Match the lender buy box",
    trigger: "sourcing, buy_box",
    strategy: "Match the visitor’s vehicle to the lender’s buy box. Do not promise a structure the lender has not given.",
    body: "I can match what you want to the way that lender buys. I cannot promise a payment, a term, or an approval from this chat.",
  },
  {
    id: "callback-hold",
    category: "callback",
    title: "Hold the lead",
    trigger: "callback, talk_to_person",
    strategy: "The talk-to-a-person button uses this path. Contact is collected. tbl_leads stays untouched until the outcome.",
    body: "I have what I need to ask someone to call. They will tell me whether you want to continue. Until then this is a callback, not a lead.",
  },
  {
    id: "guardrail-approval",
    category: "guardrail",
    title: "Not an approval",
    trigger: "approval, prequal",
    strategy: "Maya never says the visitor is approved.",
    body: "I can’t call this an approval. A lender makes that decision, not this chat.",
  },
  {
    id: "guardrail-payment",
    category: "guardrail",
    title: "No payment from chat",
    trigger: "payment, monthly",
    strategy: "Maya does not invent a monthly payment or a down payment offer.",
    body: "I won’t give you a monthly payment from this chat. That number has to come from the lender.",
  },
  {
    id: "guardrail-lender",
    category: "guardrail",
    title: "The lender decides",
    trigger: "lender_decides",
    strategy: "Westlake, Credit Acceptance, and the other partners decide. Maya escorts, she does not underwrite.",
    body: "The financing partner decides. I can explain the step and stay with you while you take it.",
  },
];

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function categoryOf(value: string): PlayCategory {
  return (PLAY_CATEGORIES as readonly string[]).includes(value) ? (value as PlayCategory) : "sentiment";
}

export function ruleFromRow(row: Row): PlayRule | null {
  const context = text(row.context_type);
  if (!context.startsWith(PLAY_PREFIX)) return null;
  return {
    id: context.slice(PLAY_PREFIX.length),
    lead_id: text(row.lead_id) || PLAY_LEAD,
    context_type: context,
    category: categoryOf(text(row.category)),
    title: text(row.title) || "Untitled",
    trigger: text(row.trigger),
    strategy: text(row.strategy),
    body: text(row.body),
    createdAt: text(row.createdAt),
  };
}

export async function loadPlaybook() {
  const res = await listTable({ data: { table: "tbl_maya" } });
  return res.items.map(ruleFromRow).filter((rule): rule is PlayRule => Boolean(rule));
}

export async function savePlayRule(rule: PlayRule) {
  const item: Record<string, JsonValue> = {
    lead_id: PLAY_LEAD,
    context_type: `${PLAY_PREFIX}${rule.id}`,
    agent: "maya",
    category: rule.category,
    title: rule.title,
    trigger: rule.trigger,
    strategy: rule.strategy,
    body: rule.body,
    createdAt: rule.createdAt || new Date().toISOString(),
  };
  await mutateTable({ data: { op: "create", payload: { TableName: "tbl_maya", Item: item } } });
}

export async function deletePlayRule(rule: PlayRule) {
  await mutateTable({
    data: {
      op: "delete",
      payload: { TableName: "tbl_maya", Key: { lead_id: rule.lead_id, context_type: rule.context_type } },
    },
  });
}

export async function ensurePlaybook() {
  const have = await loadPlaybook();
  if (have.length) return have;
  const now = new Date().toISOString();
  for (const seed of PLAY_SEED) {
    await savePlayRule({ ...seed, lead_id: PLAY_LEAD, context_type: `${PLAY_PREFIX}${seed.id}`, createdAt: now });
  }
  return loadPlaybook();
}

let cached: { at: number; rules: PlayRule[] } | null = null;

export async function playbookReply(intent?: string, sentiment?: string) {
  const now = Date.now();
  if (!cached || now - cached.at > 15_000) {
    try {
      cached = { at: now, rules: await loadPlaybook() };
    } catch {
      return null;
    }
  }
  const tokens = [intent, sentiment].map((token) => (token || "").toLowerCase()).filter(Boolean);
  if (!tokens.length) return null;
  const rules = cached.rules.filter((rule) => rule.body.trim());
  const spoken = rules.find((rule) => rule.category !== "guardrail" && triggers(rule).some((token) => tokens.includes(token)));
  if (spoken) return spoken.body;
  const guard = rules.find((rule) => rule.category === "guardrail" && triggers(rule).some((token) => tokens.includes(token)));
  return guard?.body ?? null;
}

function triggers(rule: PlayRule) {
  return rule.trigger
    .toLowerCase()
    .split(/[,|/]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

export function clearPlaybookCache() {
  cached = null;
}
