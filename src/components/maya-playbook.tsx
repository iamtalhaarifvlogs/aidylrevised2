import { useEffect, useState, type FormEvent } from "react";
import {
  PLAY_CATEGORIES,
  clearPlaybookCache,
  deletePlayRule,
  ensurePlaybook,
  savePlayRule,
  type PlayCategory,
  type PlayRule,
} from "@/lib/maya-playbook";
import { cn } from "@/lib/utils";

const EMPTY = {
  category: "sentiment" as PlayCategory,
  title: "",
  trigger: "",
  strategy: "",
  body: "",
};

export function MayaPlaybook() {
  const [rules, setRules] = useState<PlayRule[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    const next = await ensurePlaybook();
    setRules(next.sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title)));
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not read Maya’s book."));
  }, []);

  function edit(rule: PlayRule) {
    setEditing(rule.id);
    setForm({ category: rule.category, title: rule.title, trigger: rule.trigger, strategy: rule.strategy, body: rule.body });
    setNote("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    setBusy(true);
    setError("");
    try {
      const id = editing || `custom-${Date.now().toString(36)}`;
      const existing = rules.find((rule) => rule.id === id);
      await savePlayRule({
        id,
        lead_id: "agent-maya",
        context_type: `pap-play-${id}`,
        category: form.category,
        title: form.title.trim(),
        trigger: form.trigger.trim(),
        strategy: form.strategy.trim(),
        body: form.body.trim(),
        createdAt: existing?.createdAt || new Date().toISOString(),
      });
      clearPlaybookCache();
      setForm(EMPTY);
      setEditing(null);
      setNote(editing ? "Updated. Premier Auto Plus will use this reply when the trigger matches." : "Added. Premier Auto Plus will use it when the trigger matches.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that rule.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(rule: PlayRule) {
    setError("");
    try {
      await deletePlayRule(rule);
      clearPlaybookCache();
      if (editing === rule.id) {
        setEditing(null);
        setForm(EMPTY);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete that rule.");
    }
  }

  return (
    <section>
      <p className="text-xs tracking-[0.18em] text-brass uppercase">Premier Auto Plus</p>
      <h2 className="mt-1 font-display text-4xl">Maya’s replies and strategies</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Sentiment, handover, negotiation, the callback path, and the guardrails she uses on the public site. Edit any of them. The site uses the reply you save when the visitor’s intent or sentiment matches the trigger.
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <form onSubmit={save} className="space-y-3 rounded-3xl border border-line bg-surface p-5 lg:col-span-2">
          <h3 className="font-display text-2xl">{editing ? "Edit this rule" : "Add a rule"}</h3>
          <label className="block text-sm">
            Kind
            <select
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value as PlayCategory })}
              className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2"
            >
              {PLAY_CATEGORIES.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Title
            <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2" />
          </label>
          <label className="block text-sm">
            Trigger
            <input value={form.trigger} onChange={(event) => setForm({ ...form, trigger: event.target.value })} placeholder="confused, rate_gap" className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2" />
          </label>
          <label className="block text-sm">
            Strategy
            <textarea value={form.strategy} onChange={(event) => setForm({ ...form, strategy: event.target.value })} className="mt-1 min-h-20 w-full rounded-xl border border-line bg-bg px-3 py-2" />
          </label>
          <label className="block text-sm">
            What Maya says
            <textarea value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} className="mt-1 min-h-28 w-full rounded-xl border border-line bg-bg px-3 py-2" />
          </label>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          {note ? <p className="text-sm text-forest">{note}</p> : null}
          <div className="flex gap-3">
            <button disabled={busy} className="rounded-full bg-ink px-4 py-2 text-sm text-paper disabled:opacity-60">{busy ? "Saving…" : editing ? "Save changes" : "Add rule"}</button>
            {editing ? (
              <button type="button" className="text-sm text-muted" onClick={() => { setEditing(null); setForm(EMPTY); }}>Cancel</button>
            ) : null}
          </div>
        </form>
        <div className="space-y-3 lg:col-span-3">
          {rules.length === 0 ? <p className="text-sm text-muted">Loading Maya’s book…</p> : null}
          {PLAY_CATEGORIES.map((category) => {
            const group = rules.filter((rule) => rule.category === category);
            if (!group.length) return null;
            return (
              <div key={category}>
                <p className="text-xs tracking-[0.16em] text-brass uppercase">{category}</p>
                <ul className="mt-2 space-y-2">
                  {group.map((rule) => (
                    <li key={rule.id} className={cn("rounded-3xl border border-line bg-surface p-4", editing === rule.id && "border-brass")}>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-xl">{rule.title}</h3>
                        <div className="flex shrink-0 gap-3 text-sm">
                          <button type="button" className="text-brass" onClick={() => edit(rule)}>Edit</button>
                          <button type="button" className="text-red-700" onClick={() => void remove(rule)}>Delete</button>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-muted">Trigger: {rule.trigger || "—"}</p>
                      <p className="mt-2 text-sm">{rule.strategy}</p>
                      <p className="mt-2 text-sm text-ink/80">{rule.body}</p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
