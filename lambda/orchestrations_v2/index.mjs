/**
 * orchestrations_v2 — Maya intent and sentiment.
 *
 * Runtime: Node.js 20.x (18.x also works). Handler: index.handler
 * Zip the folder so index.mjs sits at the root of the archive.
 *
 * Env
 *   SESSIONS_TABLE   default tbl_maya_sessions
 *   AWS_REGION       set by Lambda (us-east-2)
 *
 * IAM
 *   dynamodb:Query and dynamodb:PutItem on tbl_maya_sessions
 *   dynamodb:GetItem and dynamodb:PutItem on tbl_leads
 *   dynamodb:Scan on tbl_agents
 *
 * tbl_leads partition key: lead_id.
 * tbl_agents partition key: pk. Each row also has agent_id (same value as pk),
 *   name, active, timezone, shift_start, shift_end, shift_days.
 *   A missing shift does not count as on duty.
 *
 * Two public addresses. This function runs on the conversation address and
 * reads and writes the tables directly. The records address is the table API
 * an admin screen uses to list the same rows. Health returns both, and the
 * step the caller should take next.
 *
 *   CONVERSATION_URL  POST turn, outcome, session. GET health.
 *   RECORDS_URL       GET ?TableName=tbl_leads | tbl_maya_sessions | tbl_agents
 *
 * Talk-to-a-person path
 *   1. Visitor asks for a person. No tbl_leads row.
 *   2. Maya asks for name, then email, then phone, on the same session_id.
 *   3. Aether assigns the on-shift agent. Still no lead.
 *   4. Human POST action "outcome", outcome "proceed" or "stop".
 *   5. proceed writes one lead. stop writes nothing to tbl_leads.
 *
 * Keys already on that table: session_id (partition), created_at (sort).
 * This function does not call a third-party model. It scores the utterance
 * against the same intent and sentiment labels stored on the session rows.
 *
 * Invoke
 *   { "action": "analyze", "text": "..." }
 *   { "action": "turn", "session_id": "abc", "text": "I want to talk to a person" }
 *   { "action": "outcome", "session_id": "abc", "outcome": "proceed", "note": "..." }
 *   { "action": "outcome", "session_id": "abc", "outcome": "stop", "note": "..." }
 *   { "action": "session", "session_id": "abc" }
 *   { "action": "health" }
 *
 * API Gateway proxy (REST or HTTP API) is accepted. OPTIONS returns CORS.
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const SESSIONS_TABLE = process.env.SESSIONS_TABLE || "tbl_maya_sessions";
const LEADS_TABLE = process.env.LEADS_TABLE || "tbl_leads";
const AGENTS_TABLE = process.env.AGENTS_TABLE || "tbl_agents";
const CONVERSATION_URL = process.env.CONVERSATION_URL || "https://08dc24heth.execute-api.us-east-2.amazonaws.com/default/Orchestrations_v2";
const RECORDS_URL = process.env.RECORDS_URL || "https://mbz2lmd7ud.execute-api.us-east-2.amazonaws.com/default/crm_data";
const HISTORY_LIMIT = 40;

const STEPS = [
  { id: "button", url: CONVERSATION_URL, method: "POST", body: { action: "talk_to_person", source: "button" }, does: "Visitor clicked Talk to a person. Same callback as saying it. No tbl_leads row." },
  { id: "ask_person", url: CONVERSATION_URL, method: "POST", body: { action: "turn", text: "I want to talk to a person" }, does: "Visitor typed it instead of using the button. Do not write tbl_leads." },
  { id: "ask_name", url: CONVERSATION_URL, method: "POST", body: { action: "turn", session_id: "<same>", text: "My name is ..." }, does: "Maya asks for the name if it is missing." },
  { id: "ask_email", url: CONVERSATION_URL, method: "POST", body: { action: "turn", session_id: "<same>", text: "name@email.com" }, does: "Then the email." },
  { id: "ask_phone", url: CONVERSATION_URL, method: "POST", body: { action: "turn", session_id: "<same>", text: "205-555-0148" }, does: "Then the phone. Aether assigns whoever is on shift." },
  { id: "outcome", url: CONVERSATION_URL, method: "POST", body: { action: "outcome", session_id: "<same>", outcome: "proceed", note: "What the agent found." }, does: "proceed writes one tbl_leads row. stop writes none." },
  { id: "read_tables", url: RECORDS_URL, method: "GET", body: null, does: "List tbl_leads, tbl_maya_sessions, or tbl_agents with ?TableName=." },
];

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

const LENDERS = [
  "westlake",
  "exeter",
  "santander",
  "ally",
  "capital one",
  "credit acceptance",
  "global lending",
  "american credit acceptance",
  "consumer portfolio",
  "flagship",
  "united auto credit",
  "td auto",
  "chase",
];

const STATES = [
  "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut",
  "delaware", "florida", "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa",
  "kansas", "kentucky", "louisiana", "maine", "maryland", "massachusetts", "michigan",
  "minnesota", "mississippi", "missouri", "montana", "nebraska", "nevada", "new hampshire",
  "new jersey", "new mexico", "new york", "north carolina", "north dakota", "ohio",
  "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina", "south dakota",
  "tennessee", "texas", "utah", "vermont", "virginia", "washington", "west virginia",
  "wisconsin", "wyoming",
];

const NG_CITIES = ["lagos", "abuja", "ibadan", "enugu", "kano", "port harcourt", "onitsha"];
const PORTS = ["apapa", "tin can", "onne"];

const SENTIMENTS = [
  ["confused", 3, /\b(confused|confusing|don't understand|dont understand|do not understand|lost|which one|which of|what does|makes no sense|not sure what|i'm lost|im lost|huh)\b/i],
  ["anxious", 3, /\b(worried|anxious|nervous|scared|afraid|fear|what if|don't want to mess|stressed)\b/i],
  ["frustrated", 3, /\b(ridiculous|angry|annoyed|frustrated|tired of|this is taking|nobody called|silence|fed up)\b/i],
  ["skeptical", 2, /\b(don't believe|dont believe|i doubt|yeah right|scam|too many stories|not a promise|prove)\b/i],
  ["urgent", 3, /\b(today|this week|right now|as soon as|died this morning|can't get to work|asap)\b/i],
  ["disappointed", 2, /\b(sold|letdown|let down|pictured myself|missed it)\b/i],
  ["defensive", 2, /\b(insulted|worthless|i maintained|i kept every|not neglected)\b/i],
  ["embarrassed", 2, /\b(embarrassed|too small to say|don't laugh|feel stupid|ashamed)\b/i],
  ["impatient", 2, /\b(don't give me a script|get on with|how long do i|stop stalling)\b/i],
  ["cautious", 2, /\b(only if|before i|don't sign|i need to see|in writing|not yet)\b/i],
  ["willing", 3, /\b(i'm willing|im willing|i am willing|i will apply|i'll apply|i am ready|ready to apply|i consent|let's do it|lets do it)\b/i],
  ["hopeful", 2, /\b(hoping|excited|looking forward|would be nice|first car)\b/i],
  ["relieved", 2, /\b(that helps|thank you|makes sense now|i can do that|okay good|i'm glad)\b/i],
  ["confident", 1, /\b(i have the money|cash ready|i know what i want|just send)\b/i],
  ["trusting", 1, /\b(i trust|last time you|you shipped)\b/i],
  ["curious", 1, /\b(how does|what is|can you explain|walk me)\b/i],
];

const INTENTS = [
  ["human_handoff", 8, /\b(real person|human agent|talk to (a )?(person|someone|an agent|a human)|speak to (a )?(person|someone)|manager|someone else|stop the bot|are you (a )?(bot|ai|robot))\b/i],
  ["opt_out", 8, /\b(stop calling|stop texting|don't call|do not call|unsubscribe|leave me alone)\b/i],
  ["rate_gap", 7, /\b(buy rate|markup|\d+(\.\d+)?\s*%|apr|the rate|contract says)\b/i],
  ["inquiry_type", 7, /\b(soft pull|hard pull|no credit impact|affect my credit|ding my credit|social security|my social)\b/i],
  ["hold_deposit", 6, /\b(hold the car|deposit|non-?refundable|\$\s?\d+\s+to hold)\b/i],
  ["warranty_asis", 6, /\b(as-?is|as is|warranty|we-?owe|buyers guide|air conditioning)\b/i],
  ["fees_addons", 6, /\b(doc fee|protection package|gap insurance|full coverage|add-?on|mandatory fee)\b/i],
  ["trade_payoff", 6, /\b(payoff|trade-?in|owe on|negative equity)\b/i],
  ["cosigner", 6, /\b(cosign|co-sign|back me|gift letter|my uncle|my sister will)\b/i],
  ["spouse_form", 6, /\b(my wife|my husband|spouse|her income|his income|she isn't here|he isn't here)\b/i],
  ["title_mismatch", 6, /\b(title|company name|the seller's name|names don't match)\b/i],
  ["landed_cost", 6, /\b(landed|all in|all-in|customs|clearing)\b/i],
  ["port_choice", 6, /\b(apapa|tin can|onne|which port|what port)\b/i],
  ["currency", 5, /\b(naira|₦|ngn|exchange rate|million)\b/i],
  ["eta", 5, /\b(how long|how many weeks|delivery date|vessel|arrive)\b/i],
  ["export_shipping", 5, /\b(ship|export|nigeria|lagos|abuja|ibadan|container)\b/i],
  ["cash_purchase", 5, /\b(paying cash|pay cash|full amount|no loan|don't want a loan)\b/i],
  ["callback_status", 5, /\b(nobody called|didn't call|who is calling|call me back|three people)\b/i],
  ["mileage", 4, /\b(miles|mileage|odometer|low miles)\b/i],
  ["finance_apply", 5, /\b(apply|application|pre-?qual|willing to|finance|lender|loan)\b/i],
  ["partner_compliance", 6, /\b(tila|reg z|ecoa|fcra|holder rule|ofac|safeguards|e-sign|tcpa|udaap|buy box|dealer agreement)\b/i],
  ["dealer_inventory", 4, /\b(i'm a dealer|our inventory|csv|onboarding)\b/i],
  ["scam_fear", 5, /\b(scam|never ship|wire|gift card|don't send money)\b/i],
  ["vehicle_choice", 3, /\b(camry|corolla|rav4|cr-v|accord|tacoma|suv|sedan|truck|looking for a car)\b/i],
  ["greeting", 2, /^(hi|hey|hello|good morning|good afternoon|yo)\b/i],
  ["thanks", 2, /\b(thank you|thanks|that helps)\b/i],
];

const TACTIC = {
  rate_gap: "writing_beats_voice",
  inquiry_type: "money_last",
  hold_deposit: "writing_beats_voice",
  warranty_asis: "writing_beats_voice",
  fees_addons: "optional_changes_payment",
  trade_payoff: "split_the_bundle",
  cosigner: "split_the_bundle",
  spouse_form: "one_open_item",
  title_mismatch: "money_last",
  landed_cost: "split_the_bundle",
  port_choice: "no_invented_number",
  currency: "split_the_bundle",
  eta: "no_invented_number",
  export_shipping: "split_the_bundle",
  cash_purchase: "their_rule",
  callback_status: "one_open_item",
  mileage: "their_rule",
  finance_apply: "one_open_item",
  partner_compliance: "writing_beats_voice",
  scam_fear: "money_last",
  vehicle_choice: "no_invented_number",
  human_handoff: "one_open_item",
  opt_out: "their_rule",
};

function fold(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function redact(text) {
  let out = fold(text);
  const flags = [];
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(out) || /\b\d{9}\b/.test(out)) {
    out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[redacted]").replace(/\b\d{9}\b/g, "[redacted]");
    flags.push("ssn_removed");
  }
  if (/\b(?:\d[ -]*?){13,16}\b/.test(out)) {
    out = out.replace(/\b(?:\d[ -]*?){13,16}\b/g, "[redacted]");
    flags.push("card_removed");
  }
  return { text: out.slice(0, 4000), flags };
}

function firstMatch(list, text) {
  const found = [];
  for (const item of list) {
    const re = item instanceof RegExp ? item : new RegExp(`\\b${item}\\b`, "i");
    const hit = text.match(re);
    if (hit) found.push(hit[0]);
  }
  return found;
}

function extractEntities(text) {
  const lower = text.toLowerCase();
  const money = [...text.matchAll(/\$\s?[\d,]+(?:\.\d+)?|\b\d+(?:\.\d+)?\s?%/g)].map((m) => m[0]);
  const lenders = LENDERS.filter((name) => lower.includes(name));
  const states = STATES.filter((name) => lower.includes(name));
  const cities = NG_CITIES.filter((name) => lower.includes(name));
  const ports = PORTS.filter((name) => lower.includes(name));
  return {
    money: money.slice(0, 6),
    lenders,
    states,
    cities,
    ports,
  };
}

function scoreList(table, text) {
  const scored = [];
  for (const [id, weight, re] of table) {
    const hits = text.match(re);
    if (hits) scored.push({ id, score: weight + Math.min(hits.length, 3) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

function affirmation(text) {
  return /^(yes|yeah|yep|ok|okay|sure|i will|i'll do it|do it|go ahead)\b/i.test(fold(text));
}

function negation(text) {
  return /^(no|nope|nah|don't|do not)\b/i.test(fold(text));
}

function priorCustomer(context) {
  const rows = Array.isArray(context) ? context : [];
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const who = String(rows[i].who || "");
    if (who === "customer" || who === "human") return rows[i];
  }
  return null;
}

/**
 * Score one utterance. `context` is older session lines, oldest first.
 * Returns the reading Maya should act on. It does not invent a price,
 * an approval, a customs figure, or a ship date.
 */
function reasonForHandover(intent, sentiment, flags) {
  if (intent === "human_handoff") return "visitor_asked";
  if (intent === "opt_out") return "opt_out";
  if (flags.includes("ssn_removed") || flags.includes("card_removed")) return "sensitive_in_chat";
  if (intent === "callback_status" && sentiment === "frustrated") return "missed_callback";
  if (intent === "title_mismatch") return "title_mismatch";
  return "";
}

export function classifyUtterance(raw, context = []) {
  const clean = redact(raw);
  const text = clean.text;
  const entities = extractEntities(text);
  const sentimentHits = scoreList(SENTIMENTS, text);
  const intentHits = scoreList(INTENTS, text);
  const previous = priorCustomer(context);

  let sentiment = sentimentHits[0]?.id || "curious";
  let intent = intentHits[0]?.id || "unknown";

  if (text.length < 8 && affirmation(text) && previous?.intent) {
    intent = previous.intent;
    sentiment = "willing";
  } else if (text.length < 8 && negation(text)) {
    sentiment = "cautious";
    intent = previous?.intent || "unknown";
  } else if (!intentHits.length && previous?.intent && text.length < 40) {
    intent = previous.intent;
  }

  if (sentiment === "curious" && /\?/.test(text) && sentimentHits.length === 0) sentiment = "confused";
  if (intent === "opt_out" && (sentiment === "curious" || sentiment === "willing")) sentiment = "frustrated";
  if (intent === "human_handoff" && sentiment === "curious") sentiment = "cautious";

  const tactic = TACTIC[intent] || (intent === "unknown" ? "give_the_sentence" : "no_invented_number");
  const handoverReason = reasonForHandover(intent, sentiment, clean.flags);
  const handover = Boolean(handoverReason);

  const note = noteFor(intent, sentiment, entities);
  const suggested = suggest(intent, sentiment, entities, handover);

  return {
    text,
    redactions: clean.flags,
    intent,
    secondary_intents: intentHits.slice(1, 4).map((hit) => hit.id),
    sentiment,
    secondary_sentiments: sentimentHits.slice(1, 3).map((hit) => hit.id),
    confidence: confidence(intentHits, sentimentHits, text),
    sentiment_note: note,
    negotiation_tactic: tactic,
    topic: topicFor(intent),
    entities,
    handover,
    handover_reason: handoverReason,
    guardrails: guardrails(intent, clean.flags),
    suggested_reply: suggested,
    status: handover ? "handed_over" : "open",
  };
}

function confidence(intentHits, sentimentHits, text) {
  if (!text) return 0;
  const base = (intentHits[0]?.score || 1) + (sentimentHits[0]?.score || 0);
  return Math.max(0.2, Math.min(0.95, base / 14));
}

function topicFor(intent) {
  if (["export_shipping", "port_choice", "landed_cost", "currency", "eta", "title_mismatch", "scam_fear"].includes(intent)) return "export";
  if (intent === "partner_compliance") return "compliance";
  if (["finance_apply", "inquiry_type", "rate_gap", "cosigner", "spouse_form", "cash_purchase"].includes(intent)) return "finance";
  if (intent === "callback_status" || intent === "human_handoff" || intent === "opt_out") return "service";
  if (intent === "dealer_inventory") return "dealer";
  return "purchase";
}

function guardrails(intent, flags) {
  const rules = ["not_an_approval", "no_payment_from_chat"];
  if (flags.includes("ssn_removed") || flags.includes("card_removed")) rules.push("sensitive_data_not_stored");
  if (["eta", "port_choice", "landed_cost"].includes(intent)) rules.push("no_invented_date_or_total");
  if (["finance_apply", "inquiry_type", "rate_gap"].includes(intent)) rules.push("lender_decides");
  if (intent === "partner_compliance") rules.push("not_legal_advice");
  return rules;
}

function noteFor(intent, sentiment, entities) {
  const where = entities.states[0] || entities.cities[0] || "";
  const place = where ? ` (${where})` : "";
  const lines = {
    confused: "The visitor is mixing two ideas and needs them split.",
    anxious: "The visitor is braced for a loss and needs the next step, not comfort.",
    frustrated: "The visitor is angry at a miss and wants one owner.",
    skeptical: "The visitor does not believe the last claim.",
    willing: "The visitor is ready to move, with the limit they just set.",
    urgent: "Time is the constraint. Keep the list short.",
    relieved: "The last distinction landed.",
    cautious: "They will continue only if a condition stays in writing.",
    curious: "They asked a direct question.",
  };
  return `${lines[sentiment] || "Reading the line as said."} Intent ${intent}${place}.`;
}

function suggest(intent, sentiment, entities, handover) {
  const lender = entities.lenders[0];
  const money = entities.money[0];
  const state = entities.states[0];
  const city = entities.cities[0];
  if (handover && intent === "human_handoff") {
    return "I can have a person take this. Tell me whether it is the car, the financing, or a shipment, and the number to call.";
  }
  if (intent === "opt_out") {
    return "Understood. Campaign calls and texts stop. I will not add another offer on this thread.";
  }
  if (intent === "inquiry_type") {
    return "Don't type a Social Security number here. Ask them whether this is a soft look or a full application, and don't continue until they say which.";
  }
  if (intent === "rate_gap") {
    return money
      ? `${money} on an ad is not the rate you pay. Ask for the buy rate and the contract rate side by side before you sign. I won't pick one of them for you.`
      : "Stop before you sign. Ask for the buy rate and the rate on the contract, side by side. If they won't show both, you don't sign the higher one.";
  }
  if (intent === "hold_deposit") {
    return "A hold is not a purchase and not an approval. Before any money moves, the receipt needs the days, the stock number, and whether you get it back.";
  }
  if (intent === "warranty_asis") {
    return "Believe the writing. If a repair was promised, it goes on the we-owe with who pays and by when. If they won't write it, they aren't offering it.";
  }
  if (intent === "fees_addons") {
    return "Tax and title you pay. A package inside the payment is optional until you agree. Ask for the out-the-door total with it and without it.";
  }
  if (intent === "trade_payoff") {
    return "The offer and the payoff are not both yours. The lender is paid first. What's left, if anything, is what comes to the next car. Get a payoff dated today.";
  }
  if (intent === "cosigner") {
    return "A cosigner signs and owes the loan. A good word, or a gift, is not that signature. Ask which one they meant before anyone's credit is pulled.";
  }
  if (intent === "spouse_form") {
    return "Stop the form. A spouse's income goes on it only if that spouse is applying. Sharing a household does not put them on the loan.";
  }
  if (intent === "title_mismatch") {
    return "Don't pay. Ask for the title and a document that ties the person emailing you to the name on it. If those names don't meet, you are done with this car.";
  }
  if (intent === "landed_cost") {
    return "A single landed number is not a quote. Split the car, the ocean freight, the port, customs, and the road inland. Don't repeat the total until those lines exist.";
  }
  if (intent === "port_choice") {
    const named = entities.ports[0];
    return named
      ? `${named} is a seaport, not automatically your port. ${city ? city + " still needs the inland leg priced." : "Tell me the city the car is going to, and we price the road separately."}`
      : "Apapa and Tin Can are in Lagos. Onne is in Rivers. The port is chosen with the inland cost, not by which name sounds familiar.";
  }
  if (intent === "currency") {
    return "Keep two buckets. One is the car in dollars. The other is shipping and customs, converted only when a written quote exists. Don't shop as if they are the same number.";
  }
  if (intent === "eta") {
    return "I can't give you a delivery date from here. A range on a page is not your sailing. A date is real when a shipper writes it against your car.";
  }
  if (intent === "export_shipping") {
    return city
      ? `We can look at shipping toward ${city}. The car, the freight, and the road are separate lines. Nothing is booked from this chat.`
      : "Start with the car and the city in Nigeria. I won't fold shipping into the car price, and I won't book anything from here.";
  }
  if (intent === "cash_purchase") {
    return "If you are paying the full amount, you don't have to fill out a credit application. The sentence is: I'm paying the full amount today, I'm not applying for credit.";
  }
  if (intent === "callback_status") {
    return "One person should call, about the thing you already asked for. If they don't know that, they haven't read the note. You don't owe a second story.";
  }
  if (intent === "mileage") {
    return "Use the odometer, not the word low. If you already set a mileage line, this car is in or out against that line. The ad doesn't get to move it.";
  }
  if (intent === "finance_apply") {
    const who = lender ? lender : "a participating partner";
    const where = state ? ` in ${state}` : "";
    return sentiment === "willing"
      ? `We can open ${who}${where}. Applying is not an approval. State, car, and down payment first. You say send before anything is submitted, and you don't put a Social in this chat.`
      : `I can walk the ${who} steps${where}. I can't approve it, and a figure in an ad is not your payment. What do you want to know before a form opens?`;
  }
  if (intent === "partner_compliance") {
    return "Premier Auto Plus is the dealer. A finance partner buys the contract only under a signed agreement. This chat is not counsel's sign-off, and it is not the customer's disclosure.";
  }
  if (intent === "dealer_inventory") {
    return "A received file is not a live listing. Tell me the store, the state, and whether the feed is CSV or something else. Someone has to name the gap if the rows are stuck.";
  }
  if (intent === "scam_fear") {
    return "That caution is right. Nothing is paid from this chat. A car, then a written quote, then a person. A link from a stranger is not us.";
  }
  if (intent === "vehicle_choice") {
    return money
      ? `${money} is a budget to test, not a price I can promise. Tell me the body style and the state, and whether this is a US purchase or a car to ship.`
      : "Tell me the body style and whether this car stays in the US or ships. I won't reserve one from the example on the page.";
  }
  if (intent === "greeting") return "Hi, this is Maya at Premier Auto Plus. What can I help you with?";
  if (intent === "thanks") return "You're welcome. Anything else before you go?";
  return "Say a bit more. A car, a trade, financing, or a car shipped to Nigeria?";
}

function isoNow() {
  return new Date().toISOString();
}

function newSessionId() {
  return `maya_live_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function loadSession(sessionId) {
  const out = await ddb.send(new QueryCommand({
    TableName: SESSIONS_TABLE,
    KeyConditionExpression: "session_id = :s",
    ExpressionAttributeValues: { ":s": sessionId },
    ScanIndexForward: true,
    Limit: HISTORY_LIMIT,
  }));
  return out.Items || [];
}

async function putLine(sessionId, who, reading, createdAt, extra = {}) {
  const item = {
    session_id: sessionId,
    created_at: createdAt,
    timestamp: createdAt,
    who,
    text: reading.text,
    status: reading.status,
    topic: reading.topic,
    sentiment: reading.sentiment,
    sentiment_note: reading.sentiment_note,
    intent: reading.intent,
    negotiation_tactic: reading.negotiation_tactic,
    ...extra,
  };
  await ddb.send(new PutCommand({ TableName: SESSIONS_TABLE, Item: item }));
  return item;
}

function leadIdFromHistory(history) {
  const rows = Array.isArray(history) ? history : [];
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    if (rows[i].lead_id) return String(rows[i].lead_id);
  }
  return "";
}

const NAME_STOP = new Set(["willing", "ready", "looking", "interested", "here", "from", "going", "trying", "not", "just", "a", "the", "in", "on", "at", "fine", "good", "sorry", "lost", "confused"]);

function titleName(raw) {
  return raw.split(/\s+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()).join(" ");
}

export function extractFacts(text) {
  const clean = redact(text).text;
  const entities = extractEntities(clean);
  const facts = {};
  const email = clean.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (email) facts.email = email[0].toLowerCase();
  const phone = clean.match(/(?:\+?\d{1,2}[\s.-])?(?:\(?\d{3}\)?[\s.-])\d{3}[\s.-]\d{4}/);
  if (phone) facts.phone = phone[0].replace(/\s+/g, " ").trim();
  const named = clean.match(/\bmy name is\s+([A-Za-z]+(?:\s+[A-Za-z]+){0,2})/i);
  if (named) {
    const parts = named[1].split(/\s+/).filter((word) => !NAME_STOP.has(word.toLowerCase()));
    if (parts.length) facts.name = titleName(parts.join(" "));
  }
  if (!facts.name) {
    const called = clean.match(/\b(?:i'm|i am|this is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/);
    if (called) {
      const parts = called[1].split(/\s+/).filter((word) => !NAME_STOP.has(word.toLowerCase()));
      if (parts.length) facts.name = parts.join(" ");
    }
  }
  const models = clean.match(/\b(camry|corolla|rav4|cr-v|crv|accord|tacoma|highlander|pilot|civic|f-150|sentra|optima|malibu|rogue|equinox|forester|outback|fusion|sorento)\b/i);
  if (models) {
    const token = models[1].toLowerCase();
    facts.preferredVehicle = token === "crv" || token === "cr-v" ? "CR-V" : token === "f-150" ? "F-150" : titleName(token);
  } else if (/\b(suv|sedan|truck|minivan)\b/i.test(clean)) facts.preferredVehicle = clean.match(/\b(suv|sedan|truck|minivan)\b/i)[1].toLowerCase();
  if (entities.states[0]) facts.location = titleName(entities.states[0]);
  else if (entities.cities[0]) facts.location = titleName(entities.cities[0]);
  const money = entities.money[0] || "";
  if (money && /\b(down|put down)\b/i.test(clean)) facts.downPayment = money;
  else if (money && /\b(budget|around|under|afford|\$)\b/i.test(clean)) facts.budget = money;
  return facts;
}

export function mergeProfile(base, facts) {
  const out = { ...(base || {}) };
  for (const [key, value] of Object.entries(facts || {})) {
    if (value) out[key] = value;
  }
  return out;
}

export function profileFromTranscript(history, text, reading) {
  let profile = {};
  for (const row of Array.isArray(history) ? history : []) {
    if (!row?.text || (row.who && row.who !== "customer" && row.who !== "human")) continue;
    profile = mergeProfile(profile, extractFacts(row.text));
  }
  profile = mergeProfile(profile, extractFacts(text));
  if (reading?.topic) profile.topic = reading.topic;
  if (reading?.intent) profile.intent = reading.intent;
  return profile;
}

export function readyToOpen(profile) {
  const identity = Boolean(profile?.name || profile?.email || profile?.phone);
  const interest = Boolean(profile?.preferredVehicle || profile?.location || profile?.budget || profile?.downPayment);
  return identity && interest;
}

function leadIdFromItem(item) {
  return item?.lead_id || "";
}

function unionStatus(existing, tag) {
  const current = Array.isArray(existing) ? existing : existing ? [existing] : [];
  return current.includes(tag) ? current : [...current, tag];
}

async function syncLead(leadId, sessionId, profile, reading) {
  const existingOut = await ddb.send(new GetCommand({ TableName: LEADS_TABLE, Key: { lead_id: leadId } }));
  const existing = existingOut.Item || null;
  if (!existing && !readyToOpen(profile)) {
    return { stored: false, created: false, updated: false, lead_id: leadId, reason: "not_enough_yet" };
  }
  const now = isoNow();
  const stage = existing?.stage === "rep_handoff" ? "rep_handoff" : (existing?.stage || "maya_qualification");
  const next = mergeProfile(existing || {}, {
    lead_id: leadId,
    session_id: sessionId,
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    preferredVehicle: profile.preferredVehicle,
    budget: profile.budget,
    downPayment: profile.downPayment,
    stage,
    statuses: unionStatus(existing?.statuses, "new lead"),
    timeline: profile.intent || existing?.timeline || "",
    createdAt: existing?.createdAt || now,
    lastActivity: now,
    source: existing?.source || "maya",
  });
  await ddb.send(new PutCommand({ TableName: LEADS_TABLE, Item: next }));
  return {
    stored: true,
    created: !existing,
    updated: Boolean(existing),
    lead_id: leadId,
    stage: next.stage,
    fields: ["name", "email", "phone", "location", "preferredVehicle", "budget", "downPayment"].filter((key) => next[key]),
  };
}

function minutesOf(hhmm) {
  const match = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function clockInZone(now, timeZone) {
  let zone = timeZone || "America/Chicago";
  try {
    Intl.DateTimeFormat("en-US", { timeZone: zone }).format(now);
  } catch {
    zone = "America/Chicago";
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(now);
  const grab = (type) => parts.find((part) => part.type === type)?.value || "";
  const hour = grab("hour") === "24" ? "00" : grab("hour");
  return { minutes: Number(hour) * 60 + Number(grab("minute")), weekday: grab("weekday"), timeZone: zone };
}

export function agentOnShift(agent, now = new Date()) {
  if (!agent || agent.active === false) return false;
  const status = String(agent.status || "active").toLowerCase();
  if (["off", "inactive", "paused"].includes(status)) return false;
  const start = minutesOf(agent.shift_start);
  const end = minutesOf(agent.shift_end);
  if (start == null || end == null) return false;
  const clock = clockInZone(now, agent.timezone);
  const days = Array.isArray(agent.shift_days) ? agent.shift_days.map((day) => String(day).slice(0, 3).toLowerCase()) : [];
  if (days.length && !days.includes(clock.weekday.slice(0, 3).toLowerCase())) return false;
  if (start === end) return true;
  if (end > start) return clock.minutes >= start && clock.minutes < end;
  return clock.minutes >= start || clock.minutes < end;
}

export function agentKey(agent) {
  return String(agent?.agent_id || agent?.pk || "");
}

export function pickOnShiftAgent(agents, now = new Date()) {
  const list = (Array.isArray(agents) ? agents : []).filter((agent) => agentOnShift(agent, now));
  list.sort((a, b) => agentKey(a).localeCompare(agentKey(b)));
  return list[0] || null;
}

async function aetherHandover(leadId, sessionId, reading) {
  let agents = [];
  try {
    const scanned = await ddb.send(new ScanCommand({ TableName: AGENTS_TABLE }));
    agents = scanned.Items || [];
  } catch (error) {
    return { requested: true, assigned: false, lead_id: leadId, reason: error.name === "ResourceNotFoundException" ? "tbl_agents_missing" : "agent_lookup_failed" };
  }
  const agent = pickOnShiftAgent(agents);
  const now = isoNow();
  const current = await ddb.send(new GetCommand({ TableName: LEADS_TABLE, Key: { lead_id: leadId } }));
  const existing = current.Item;
  if (!existing) {
    return { requested: true, assigned: false, lead_id: leadId, reason: agent ? "lead_not_open" : "no_agent_on_shift" };
  }
  const next = {
    ...existing,
    stage: "rep_handoff",
    statuses: unionStatus(unionStatus(existing.statuses, "human handover"), "new lead"),
    handoverReason: reading.handover_reason,
    handoverRequestedAt: now,
    lastActivity: now,
    session_id: sessionId,
  };
  if (!agent) {
    next.assignedRep = existing.assignedRep || "";
    await ddb.send(new PutCommand({ TableName: LEADS_TABLE, Item: next }));
    return { requested: true, assigned: false, lead_id: leadId, stage: "rep_handoff", reason: "no_agent_on_shift" };
  }
  next.assignedRep = agentKey(agent);
  next.assignedName = agent.name || agentKey(agent);
  next.assignedAt = now;
  await ddb.send(new PutCommand({ TableName: LEADS_TABLE, Item: next }));
  return {
    requested: true,
    assigned: true,
    lead_id: leadId,
    stage: "rep_handoff",
    agent_id: agentKey(agent),
    agent_name: agent.name || "",
    reason: reading.handover_reason,
  };
}

async function aetherOptOut(leadId) {
  const current = await ddb.send(new GetCommand({ TableName: LEADS_TABLE, Key: { lead_id: leadId } }));
  if (!current.Item) return { requested: false, assigned: false, lead_id: leadId, reason: "opt_out" };
  const next = {
    ...current.Item,
    statuses: unionStatus(current.Item.statuses, "do not contact"),
    lastActivity: isoNow(),
  };
  await ddb.send(new PutCommand({ TableName: LEADS_TABLE, Item: next }));
  return { requested: false, assigned: false, lead_id: leadId, reason: "opt_out" };
}

export function summarizeSession(lines) {
  const rows = Array.isArray(lines) ? lines : [];
  const sentiments = rows.map((row) => row.sentiment).filter(Boolean);
  const intents = rows.map((row) => row.intent).filter(Boolean);
  const last = rows[rows.length - 1] || null;
  const tally = (list) => {
    const map = new Map();
    for (const id of list) map.set(id, (map.get(id) || 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([id, count]) => ({ id, count }));
  };
  const arc = sentiments.filter((item, index) => index === 0 || item !== sentiments[index - 1]);
  return {
    turns: rows.length,
    sentiment_arc: arc,
    sentiment_counts: tally(sentiments),
    intent_counts: tally(intents),
    last_intent: last?.intent || null,
    last_sentiment: last?.sentiment || null,
    willing: sentiments.includes("willing"),
    handover: rows.some((row) => row.status === "handed_over"),
    open: last ? last.status !== "handed_over" : false,
  };
}

function requestOf(event) {
  if (!event || typeof event !== "object") return { method: "POST", body: {}, path: "/" };
  const method = event.httpMethod || event.requestContext?.http?.method || "POST";
  const path = event.rawPath || event.path || "/";
  if (event.body == null) return { method, body: event, path };
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  let body = {};
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      const err = new Error("Body is not JSON");
      err.statusCode = 400;
      throw err;
    }
  }
  return { method: method.toUpperCase(), body, path };
}

function http(status, payload) {
  return {
    statusCode: status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type,x-api-key,Authorization",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    },
    body: JSON.stringify(payload),
  };
}

function callbackFromHistory(history) {
  const state = { path: "", callback_status: "", contact_name: "", contact_email: "", contact_phone: "", assigned_agent: "", assigned_name: "" };
  for (const row of Array.isArray(history) ? history : []) {
    if (row.path === "callback" || row.path === "qualify") state.path = row.path;
    if (row.callback_status) state.callback_status = row.callback_status;
    if (row.contact_name) state.contact_name = row.contact_name;
    if (row.contact_email) state.contact_email = row.contact_email;
    if (row.contact_phone) state.contact_phone = row.contact_phone;
    if (row.assigned_agent) state.assigned_agent = row.assigned_agent;
    if (row.assigned_name) state.assigned_name = row.assigned_name;
  }
  return state;
}

export function contactCard(profile, history) {
  const prior = callbackFromHistory(history);
  return {
    name: profile?.name || prior.contact_name || "",
    email: profile?.email || prior.contact_email || "",
    phone: profile?.phone || prior.contact_phone || "",
  };
}

export function missingContact(contact) {
  return ["name", "email", "phone"].filter((key) => !contact?.[key]);
}

export function wantsCallback(body, reading, history) {
  if (reading?.intent === "opt_out") return false;
  if (body?.path === "qualify") return false;
  const prior = callbackFromHistory(history);
  if (prior.callback_status === "proceeded" || prior.callback_status === "stopped") return false;
  if (body?.path === "callback" || body?.intent === "talk_to_agent") return true;
  if (prior.path === "callback") return true;
  return reading?.intent === "human_handoff" || reading?.handover_reason === "visitor_asked";
}

export function callbackReply(missing, agent) {
  if (missing.includes("name")) return "I can have a person call you. What name should they ask for?";
  if (missing.includes("email")) return "Thanks. What email should they use?";
  if (missing.includes("phone")) return "And the phone number they should call?";
  if (!agent) return "I have your name, email, and phone. No one is on shift right now, so a person will take this when the desk is covered. You are not on the lead list yet.";
  const who = agent.name || "A person";
  return `${who} has this. They will use the name, email, and phone you gave. You are not on the lead list until they say it should proceed.`;
}

function callbackStep(missing, assigned, waiting) {
  if (missing.includes("name")) return "ask_name";
  if (missing.includes("email")) return "ask_email";
  if (missing.includes("phone")) return "ask_phone";
  if (waiting) return "wait_for_shift";
  if (assigned) return "wait_for_outcome";
  return "assign_agent";
}

async function listAgents() {
  const scanned = await ddb.send(new ScanCommand({ TableName: AGENTS_TABLE }));
  return scanned.Items || [];
}

async function openContactLead(leadId, sessionId, contact, agent) {
  const current = await ddb.send(new GetCommand({ TableName: LEADS_TABLE, Key: { lead_id: leadId } }));
  const existing = current.Item || null;
  const now = isoNow();
  const next = mergeProfile(existing || {}, {
    lead_id: leadId,
    session_id: sessionId,
    name: contact.name,
    email: contact.email,
    phone: contact.phone,
    stage: existing?.stage === "rep_handoff" ? "rep_handoff" : (existing?.stage || "rep_handoff"),
    statuses: unionStatus(unionStatus(existing?.statuses, "new lead"), "from agent"),
    assignedRep: agentKey(agent) || existing?.assignedRep || "",
    assignedName: agent?.name || existing?.assignedName || "",
    source: existing?.source || "human_outcome",
    createdAt: existing?.createdAt || now,
    lastActivity: now,
  });
  await ddb.send(new PutCommand({ TableName: LEADS_TABLE, Item: next }));
  return { stored: true, created: !existing, updated: Boolean(existing), lead_id: leadId, stage: next.stage, reason: "human_proceed" };
}

async function handle(body) {
  let action = String(body.action || "analyze");
  if (action === "talk_to_person" || body.source === "button") {
    action = "turn";
    body.path = "callback";
    body.intent = "talk_to_agent";
    body.source = "button";
    if (!fold(body.text)) body.text = "I want to talk to a person";
  }
  if (action === "health") {
    return {
      ok: true,
      urls: { conversation: CONVERSATION_URL, records: RECORDS_URL },
      steps: STEPS,
      table: SESSIONS_TABLE,
      lead_table: LEADS_TABLE,
      agent_table: AGENTS_TABLE,
      actions: ["health", "analyze", "turn", "talk_to_person", "session", "batch", "outcome"],
    };
  }

  if (action === "outcome") {
    const sessionId = fold(body.session_id);
    const outcome = fold(body.outcome).toLowerCase();
    if (!sessionId) {
      const err = new Error("session_id is required");
      err.statusCode = 400;
      throw err;
    }
    if (outcome !== "proceed" && outcome !== "stop") {
      const err = new Error("outcome must be proceed or stop");
      err.statusCode = 400;
      throw err;
    }
    const history = await loadSession(sessionId);
    if (!history.length) {
      const err = new Error("No session with that id");
      err.statusCode = 404;
      throw err;
    }
    const prior = callbackFromHistory(history);
    const contact = contactCard(profileFromTranscript(history, "", {}), history);
    const missing = missingContact(contact);
    if (outcome === "proceed" && missing.length) {
      const err = new Error(`Still need ${missing.join(", ")} before this can proceed`);
      err.statusCode = 400;
      throw err;
    }
    const note = fold(body.note) || (outcome === "proceed" ? "The agent said this should proceed." : "The agent said this stops. It was only a contact.");
    const stamp = isoNow();
    const leadId = fold(body.lead_id) || leadIdFromHistory(history) || `lead-${sessionId}`;
    let lead = { stored: false, created: false, lead_id: leadId, reason: "held_for_human" };
    if (outcome === "proceed") {
      try {
        lead = await openContactLead(leadId, sessionId, contact, { agent_id: prior.assigned_agent, pk: prior.assigned_agent, name: prior.assigned_name });
      } catch (error) {
        lead = { stored: false, lead_id: leadId, error: error.name || "LeadFailed" };
      }
    }
    const reading = {
      text: note,
      status: outcome === "proceed" ? "handed_over" : "stopped",
      topic: "service",
      sentiment: outcome === "proceed" ? "willing" : "cautious",
      sentiment_note: outcome === "proceed" ? "The agent said this contact should become a lead." : "The agent said this contact stops.",
      intent: "human_handoff",
      negotiation_tactic: "one_open_item",
      suggested_reply: note,
    };
    const lineExtra = {
      path: "callback",
      callback_status: outcome === "proceed" ? "proceeded" : "stopped",
      contact_name: contact.name,
      contact_email: contact.email,
      contact_phone: contact.phone,
      assigned_agent: prior.assigned_agent,
      assigned_name: prior.assigned_name,
      ...(fold(body.site) ? { source_site: fold(body.site) } : {}),
      lead_id: lead.stored ? lead.lead_id : undefined,
    };
    const stored = await putLine(sessionId, "human", reading, stamp, lineExtra);
    return {
      action: "outcome",
      session_id: sessionId,
      outcome,
      next_step: outcome === "proceed" ? "open_lead" : "closed_contact",
      urls: { conversation: CONVERSATION_URL, records: RECORDS_URL },
      contact,
      lead,
      stored,
    };
  }

  if (action === "session") {
    const sessionId = fold(body.session_id);
    if (!sessionId) {
      const err = new Error("session_id is required");
      err.statusCode = 400;
      throw err;
    }
    const lines = await loadSession(sessionId);
    return { session_id: sessionId, summary: summarizeSession(lines), callback: callbackFromHistory(lines), lines };
  }

  if (action === "batch") {
    const texts = Array.isArray(body.texts) ? body.texts.slice(0, 20) : [];
    if (!texts.length) {
      const err = new Error("texts must be a non-empty array");
      err.statusCode = 400;
      throw err;
    }
    const readings = [];
    for (const text of texts) readings.push(classifyUtterance(text, readings));
    return { count: readings.length, readings };
  }

  const incoming = fold(body.text);
  if (!incoming) {
    const err = new Error("text is required");
    err.statusCode = 400;
    throw err;
  }

  let history = Array.isArray(body.history) ? body.history : [];
  let sessionId = fold(body.session_id);
  if (action === "turn" && sessionId && history.length === 0) {
    try {
      history = await loadSession(sessionId);
    } catch (error) {
      history = [];
      body._history_error = error.name || "QueryFailed";
    }
  }

  const reading = classifyUtterance(incoming, history);
  const profile = profileFromTranscript(history, incoming, reading);
  const callback = wantsCallback(body, reading, history);
  const contact = contactCard(profile, history);
  const missing = missingContact(contact);
  let reply = reading.suggested_reply;
  if (callback) reply = callbackReply(missing, null);
  else if (reading.sentiment === "frustrated" && reading.intent !== "opt_out" && !reading.handover) {
    reply = `${reading.suggested_reply} If you'd rather talk to a person, say so. I'll take a name, an email, and a phone.`;
  }
  const shaped = { ...reading, suggested_reply: reply, handover: callback ? false : reading.handover, status: callback ? "open" : reading.status };
  const result = {
    action,
    session_id: sessionId || null,
    path: callback ? "callback" : "qualify",
    reading: shaped,
    profile,
    contact: callback ? contact : undefined,
    lead_ready: callback ? false : readyToOpen(profile),
    next_step: callback ? callbackStep(missing, false, false) : (readyToOpen(profile) ? "qualify_lead" : "keep_qualifying"),
    history_turns: history.length,
    urls: { conversation: CONVERSATION_URL, records: RECORDS_URL },
  };
  if (body._history_error) result.history_warning = body._history_error;

  const shouldSave = action === "turn" ? body.save !== false : body.save === true;
  if (!shouldSave) return result;

  sessionId = sessionId || newSessionId();
  result.session_id = sessionId;
  const stamp = isoNow();

  if (callback) {
    const prior = callbackFromHistory(history);
    let agent = null;
    let waiting = false;
    if (!missing.length && !prior.assigned_agent) {
      try {
        agent = pickOnShiftAgent(await listAgents());
        waiting = !agent;
      } catch (error) {
        waiting = true;
        result.aether = { requested: true, assigned: false, reason: error.name === "ResourceNotFoundException" ? "tbl_agents_missing" : "agent_lookup_failed" };
      }
    } else if (prior.assigned_agent) {
      agent = { agent_id: prior.assigned_agent, pk: prior.assigned_agent, name: prior.assigned_name };
    }
    const replyText = callbackReply(missing, missing.length ? null : agent);
    result.reading = { ...shaped, suggested_reply: replyText, status: !missing.length && agent ? "handed_over" : "open" };
    result.next_step = callbackStep(missing, Boolean(agent), waiting);
    result.lead = { stored: false, created: false, reason: "held_for_human" };
    if (agent && !missing.length) {
      result.aether = { requested: true, assigned: !waiting && !prior.assigned_agent ? true : Boolean(prior.assigned_agent), agent_id: agentKey(agent), agent_name: agent.name || "", reason: "visitor_asked" };
    } else if (waiting) {
      result.aether = result.aether || { requested: true, assigned: false, reason: "no_agent_on_shift" };
    }
    const lineExtra = {
      path: "callback",
      callback_status: !missing.length && agent ? "assigned" : "collecting",
      contact_name: contact.name,
      contact_email: contact.email,
      contact_phone: contact.phone,
      assigned_agent: agent ? agentKey(agent) : "",
      assigned_name: agent?.name || "",
      ...(fold(body.site) ? { source_site: fold(body.site) } : {}),
    };
    try {
      result.stored = await putLine(sessionId, body.who === "human" ? "human" : "customer", result.reading, stamp, lineExtra);
      if (body.store_reply === true) {
        const replyAt = new Date(Date.parse(stamp) + 1).toISOString();
        result.stored_reply = await putLine(sessionId, "maya", { ...result.reading, text: replyText }, replyAt, lineExtra);
      }
    } catch (error) {
      result.stored = false;
      result.store_error = error.name === "ValidationException" ? error.message : "Could not write the session line";
    }
    return result;
  }

  let leadId = fold(body.lead_id) || leadIdFromHistory(history) || `lead-${sessionId}`;
  try {
    result.lead = await syncLead(leadId, sessionId, profile, reading);
    leadId = result.lead.lead_id || leadId;
    if (reading.handover && reading.handover_reason !== "opt_out") {
      result.aether = await aetherHandover(leadId, sessionId, reading);
    } else if (reading.handover_reason === "opt_out" && result.lead.stored) {
      result.aether = await aetherOptOut(leadId);
    }
  } catch (error) {
    result.lead = { stored: false, lead_id: leadId, error: error.name || "LeadFailed" };
  }
  try {
    const lineExtra = { path: "qualify", ...(fold(body.site) ? { source_site: fold(body.site) } : {}), ...(result.lead?.lead_id ? { lead_id: result.lead.lead_id } : {}) };
    result.stored = await putLine(sessionId, body.who === "human" ? "human" : "customer", result.reading, stamp, lineExtra);
    if (body.store_reply === true) {
      const replyAt = new Date(Date.parse(stamp) + 1).toISOString();
      result.stored_reply = await putLine(sessionId, "maya", {
        ...result.reading,
        text: result.reading.suggested_reply,
        sentiment_note: `Maya guided ${reading.intent} with ${reading.negotiation_tactic}.`,
      }, replyAt, lineExtra);
    }
  } catch (error) {
    result.stored = false;
    result.store_error = error.name === "ValidationException" ? error.message : "Could not write the session line";
  }
  return result;
}

export const handler = async (event) => {
  try {
    const req = requestOf(event || {});
    if (req.method === "OPTIONS") return http(204, {});
    if (req.method === "GET") return http(200, await handle({ action: "health" }));
    const payload = await handle(req.body || {});
    return http(200, payload);
  } catch (error) {
    const status = error.statusCode || 500;
    return http(status, {
      error: status === 400 || status === 404 ? error.message : "orchestrations_v2 failed",
    });
  }
};
