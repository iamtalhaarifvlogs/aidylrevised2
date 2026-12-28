import { createServerFn } from "@tanstack/react-start";

const DATA_BINDS = "https://uacf0nujhh.execute-api.us-east-2.amazonaws.com/default/Data_binds_vf";

export const sendNewsletter = createServerFn({ method: "POST" })
  .validator((data: { email: string; name: string; provider: string; subject: string; message: string }) => {
    const email = String(data?.email ?? "").trim();
    const name = String(data?.name ?? "").trim();
    const provider = String(data?.provider ?? "").trim();
    const subject = String(data?.subject ?? "").trim();
    const message = String(data?.message ?? "").trim();
    if (!email || !email.includes("@")) throw new Error("A real email is required");
    if (!subject || !message) throw new Error("Subject and message are required");
    return { email, name, provider, subject, message };
  })
  .handler(async ({ data }) => {
    const res = await fetch(DATA_BINDS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_newsletter",
        to: data.email,
        name: data.name,
        provider: data.provider,
        subject: data.subject,
        message: data.message,
      }),
    });
    const body = (await res.text()).slice(0, 600);
    return { ok: res.ok, status: res.status, body };
  });
