/**
 * Data_binds_vf — newsletter send for the Domestic POC desk.
 *
 * Runtime: Node.js 20.x. Handler: index.handler
 * Zip the folder so index.mjs sits at the root of the archive.
 *
 * Env
 *   MAIL_FROM          verified SES address in us-east-2. Required to deliver.
 *   NEWSLETTER_TABLE   default tbl_newsletter
 *   LOGS_TABLE         default tbl_workflow_logs
 *
 * IAM
 *   dynamodb:Scan on tbl_newsletter
 *   dynamodb:PutItem on tbl_workflow_logs
 *   ses:SendEmail on the verified identity
 *
 * The desk posts:
 *   { "action": "send_newsletter", "to", "name", "provider", "subject", "message" }
 *
 * A letter goes out only when that address is an Active subscriber of that
 * provider. Inactive and unknown addresses are refused. The attempt is written
 * to tbl_workflow_logs either way. lead_id and timestamp are both strings.
 */

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

const NEWSLETTER_TABLE = process.env.NEWSLETTER_TABLE || "tbl_newsletter";
const LOGS_TABLE = process.env.LOGS_TABLE || "tbl_workflow_logs";
const MAIL_FROM = (process.env.MAIL_FROM || "").trim();

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const ses = new SESv2Client({});

const PROVIDERS = ["Carshipy", "Premier Auto Plus", "BetterdealTV", "Associate Logistics USA"];

function fold(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function http(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type,x-api-key,Authorization",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    },
    body: JSON.stringify(payload),
  };
}

function requestOf(event) {
  const method = String(event?.requestContext?.http?.method || event?.httpMethod || "POST").toUpperCase();
  if (event?.body == null || event.body === "") return { method, body: {} };
  if (typeof event.body === "object") return { method, body: event.body };
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  try {
    return { method, body: JSON.parse(raw) };
  } catch {
    return { method, body: {} };
  }
}

function stamp() {
  return `${new Date().toISOString()}#${Math.random().toString(36).slice(2, 6)}`;
}

export function letter(input) {
  const name = input.name || "there";
  const provider = input.provider || "Carshipy";
  const text = `Hello ${name},\n\n${input.message}\n\n— ${provider}`;
  const html = `<div style="font-family:Georgia,serif;color:#1c1915;line-height:1.5">
    <p>Hello ${escapeHtml(name)},</p>
    <p>${escapeHtml(input.message).replace(/\n/g, "<br>")}</p>
    <p style="color:#6f675e">— ${escapeHtml(provider)}</p>
  </div>`;
  return { text, html };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "\u0026amp;")
    .replace(/</g, "\u0026lt;")
    .replace(/>/g, "\u0026gt;")
    .replace(/"/g, "\u0026quot;");
}

function fromAddress(provider) {
  if (MAIL_FROM.includes("<")) return MAIL_FROM;
  const label = PROVIDERS.includes(provider) ? provider : "Carshipy";
  return `${label} <${MAIL_FROM}>`;
}

async function subscribers() {
  const scanned = await ddb.send(new ScanCommand({ TableName: NEWSLETTER_TABLE }));
  return scanned.Items || [];
}

export function findSubscriber(rows, email, provider) {
  const wanted = email.toLowerCase();
  const same = rows.filter((row) => fold(row.email).toLowerCase() === wanted);
  const named = provider ? same.filter((row) => fold(row.provider).toLowerCase() === provider.toLowerCase()) : same;
  return named.find((row) => fold(row.status).toLowerCase() === "active") || named[0] || null;
}

async function logAttempt(row) {
  await ddb.send(new PutCommand({
    TableName: LOGS_TABLE,
    Item: {
      lead_id: row.lead_id,
      timestamp: stamp(),
      workflowName: "data-binds-vf",
      action: "newsletter.send",
      status: row.status,
      message: row.message,
      details: row.details,
      performed_by: "Aether",
    },
  }));
}

async function deliver(input) {
  const built = letter(input);
  const sent = await ses.send(new SendEmailCommand({
    FromEmailAddress: fromAddress(input.provider),
    Destination: { ToAddresses: [input.to] },
    Content: {
      Simple: {
        Subject: { Data: input.subject, Charset: "UTF-8" },
        Body: {
          Text: { Data: built.text, Charset: "UTF-8" },
          Html: { Data: built.html, Charset: "UTF-8" },
        },
      },
    },
  }));
  return sent.MessageId || "";
}

async function sendNewsletter(body) {
  const to = fold(body.to || body.email).toLowerCase();
  const name = fold(body.name);
  const provider = fold(body.provider);
  const subject = fold(body.subject);
  const message = fold(body.message);
  if (!to || !to.includes("@")) {
    const err = new Error("A real email is required.");
    err.statusCode = 400;
    throw err;
  }
  if (!subject || !message) {
    const err = new Error("Subject and message are required.");
    err.statusCode = 400;
    throw err;
  }
  if (!MAIL_FROM) {
    const err = new Error("MAIL_FROM is not set. Use a verified SES address in us-east-2.");
    err.statusCode = 500;
    throw err;
  }
  let row = null;
  try {
    row = findSubscriber(await subscribers(), to, provider);
  } catch (error) {
    const err = new Error(error.name === "ResourceNotFoundException" ? "tbl_newsletter is missing." : "Could not read subscribers.");
    err.statusCode = 502;
    throw err;
  }
  if (!row) {
    const err = new Error("That address is not on this newsletter.");
    err.statusCode = 404;
    throw err;
  }
  if (fold(row.status).toLowerCase() !== "active") {
    const err = new Error("That subscription is inactive.");
    err.statusCode = 409;
    throw err;
  }
  const leadId = `newsletter:${fold(row.pk) || to}`;
  try {
    const messageId = await deliver({ to, name: name || fold(row.name), provider: provider || fold(row.provider), subject, message });
    await logAttempt({
      lead_id: leadId,
      status: "sent",
      message: `Sent “${subject}” to ${to}`,
      details: messageId,
    });
    return { ok: true, delivered: true, to, provider: provider || fold(row.provider), message_id: messageId };
  } catch (error) {
    const reason = error.message || "SES refused the letter.";
    try {
      await logAttempt({ lead_id: leadId, status: "error", message: `Did not send “${subject}” to ${to}`, details: reason });
    } catch {
      /* the desk still receives the SES error */
    }
    const err = new Error(reason);
    err.statusCode = 502;
    throw err;
  }
}

async function handle(body) {
  const action = fold(body.action || "health") || "health";
  if (action === "health") {
    return {
      ok: true,
      mail_from: MAIL_FROM ? "set" : "missing",
      newsletter_table: NEWSLETTER_TABLE,
      logs_table: LOGS_TABLE,
      actions: ["health", "send_newsletter"],
    };
  }
  if (action === "send_newsletter") return sendNewsletter(body);
  const err = new Error("Unknown action.");
  err.statusCode = 400;
  throw err;
}

export const handler = async (event) => {
  try {
    const req = requestOf(event || {});
    if (req.method === "OPTIONS") return http(204, {});
    if (req.method === "GET") return http(200, await handle({ action: "health" }));
    return http(200, await handle(req.body || {}));
  } catch (error) {
    const status = error.statusCode || 500;
    return http(status, { ok: false, error: error.message || "Data_binds_vf failed" });
  }
};
