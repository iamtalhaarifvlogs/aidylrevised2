import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { listTable } from "@/lib/crm/gateway.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/newsletters")({ component: NewslettersPage });

const PROVIDERS = ["Carshipy", "Premier Auto Plus", "BetterdealTV", "Associate Logistics USA"] as const;
const PAGE_SIZE = 10;

type Subscriber = {
  pk: string;
  name: string;
  email: string;
  provider: string;
  status: string;
  subscribed_at: string;
};

function asText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function NewslettersPage() {
  const [rows, setRows] = useState<Subscriber[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [provider, setProvider] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let live = true;
    setLoading(true);
    listTable({ data: { table: "tbl_newsletter" } })
      .then((res) => {
        if (!live) return;
        const items = res.items.map((row) => ({
          pk: asText(row.pk) || asText(row.email),
          name: asText(row.name) || "Unnamed",
          email: asText(row.email),
          provider: asText(row.provider) || "Unset",
          status: asText(row.status) || "Unset",
          subscribed_at: asText(row.subscribed_at),
        }));
        items.sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
        setRows(items);
        setError("");
      })
      .catch((err: unknown) => {
        if (!live) return;
        setError(err instanceof Error ? err.message : "The newsletter list did not load.");
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (provider !== "all" && row.provider !== provider) return false;
      if (status !== "all" && row.status !== status) return false;
      if (!needle) return true;
      return `${row.name} ${row.email}`.toLowerCase().includes(needle);
    });
  }, [rows, query, provider, status]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const counts = PROVIDERS.map((name) => ({
    name,
    total: rows.filter((row) => row.provider === name).length,
    active: rows.filter((row) => row.provider === name && row.status === "Active").length,
  }));

  function changeFilter(next: () => void) {
    next();
    setPage(1);
  }

  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">Subscribers</p>
      <h1 className="mt-2 font-display text-4xl leading-none md:text-5xl">Newsletters</h1>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Who is on which list. Carshipy, Premier Auto Plus, BetterdealTV, and Associate Logistics USA are separate lists. Active means they still receive that letter. Inactive means they were taken off it.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {counts.map((item) => (
          <button
            key={item.name}
            type="button"
            onClick={() => changeFilter(() => setProvider(provider === item.name ? "all" : item.name))}
            className={cn(
              "rounded-xl border px-4 py-3 text-left",
              provider === item.name ? "border-ink bg-ink text-paper" : "border-line bg-surface",
            )}
          >
            <p className="text-sm">{item.name}</p>
            <p className="mt-1 font-display text-2xl tabular-nums">{item.total}</p>
            <p className={cn("text-xs", provider === item.name ? "text-paper/70" : "text-muted")}>{item.active} active</p>
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row">
        <label className="flex-1 text-xs text-muted">
          Name or email
          <input
            value={query}
            onChange={(event) => changeFilter(() => setQuery(event.target.value))}
            placeholder="Search subscribers"
            className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="text-xs text-muted md:w-56">
          Newsletter
          <select
            value={provider}
            onChange={(event) => changeFilter(() => setProvider(event.target.value))}
            className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="all">All newsletters</option>
            {PROVIDERS.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted md:w-40">
          Status
          <select
            value={status}
            onChange={(event) => changeFilter(() => setStatus(event.target.value))}
            className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="all">All</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </label>
      </div>

      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="mt-6 text-sm text-muted">Loading subscribers…</p> : null}

      {!loading && !error ? (
        <>
          <p className="mt-4 text-sm text-muted">
            Showing {filtered.length === 0 ? 0 : start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)} of {filtered.length}
          </p>
          <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Newsletter</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Since</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-muted">No subscriber matches these filters.</td>
                  </tr>
                ) : visible.map((row) => (
                  <tr key={row.pk} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">{row.name}</td>
                    <td className="px-4 py-3 text-muted">{row.email || "—"}</td>
                    <td className="px-4 py-3">{row.provider}</td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "rounded-full px-2 py-1 text-xs",
                        row.status === "Active" ? "bg-forest/10 text-forest" : "bg-brass-soft text-ink",
                      )}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted">{row.subscribed_at ? row.subscribed_at.slice(0, 10) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
              className="rounded-md border border-line px-3 py-2 text-sm disabled:opacity-40"
            >
              Previous
            </button>
            {Array.from({ length: pages }, (_, index) => index + 1).map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                className={cn(
                  "grid size-9 place-items-center rounded-md text-sm tabular-nums",
                  number === current ? "bg-ink text-paper" : "border border-line",
                )}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
              className="rounded-md border border-line px-3 py-2 text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      ) : null}
    </main>
  );
}
