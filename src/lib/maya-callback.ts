import { playbookReply } from "@/lib/maya-playbook";

const CONVERSATION_URL = "https://08dc24heth.execute-api.us-east-2.amazonaws.com/default/Orchestrations_v2";

export type MayaTurn = {
  session_id?: string | null;
  path?: string;
  next_step?: string;
  reading?: { suggested_reply?: string; intent?: string; sentiment?: string };
  error?: string;
};

export async function postMaya(body: Record<string, unknown>): Promise<MayaTurn> {
  const res = await fetch(CONVERSATION_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as MayaTurn;
  if (!res.ok) throw new Error(json.error || "Maya did not answer");
  const spoken = await playbookReply(json.reading?.intent, json.reading?.sentiment);
  if (spoken && json.reading) json.reading.suggested_reply = spoken;
  return json;
}