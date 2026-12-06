import { upgradeFor, type UpgradeTag } from "@/lib/crm/upgrade-space";

const TAG: Record<UpgradeTag, string> = {
  Open: "border-line text-ink",
  Off: "border-clay/40 text-clay",
  Deferred: "border-line text-muted",
  Unknown: "border-brass text-brass",
};

export function UpgradeSpace({ slug }: { slug: string }) {
  const pack = upgradeFor(slug);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs tracking-[0.18em] text-brass uppercase">Upgrade</p>
        <h2 className="mt-1 font-display text-3xl">{pack.title}</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">{pack.boundary}</p>
      </div>

      <ul className="grid gap-3 lg:grid-cols-2">
        {pack.spaces.map((space) => (
          <li key={space.id} className="rounded-xl border border-line bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-xl">{space.title}</h3>
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${TAG[space.tag]}`}>{space.tag}</span>
            </div>
            <p className="mt-2 text-sm">{space.holds}</p>
            <p className="mt-3 rounded-md border border-dashed border-line bg-bg px-3 py-3 text-sm text-muted">{space.leftOpen}</p>
          </li>
        ))}
      </ul>

      <section className="rounded-xl border border-line bg-surface p-4">
        <h3 className="font-display text-xl">Prompt for this CRM</h3>
        <p className="mt-1 text-sm text-muted">Left unanswered on purpose. Do not fill these with a guessed lender, vendor, or approval.</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          {pack.prompt.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}
