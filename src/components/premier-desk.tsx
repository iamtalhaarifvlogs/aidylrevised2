import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { emptyPap, PAP_THEMES, type PapBook, type PapThemeId } from "@/lib/pap-theme";
import { useAidyl } from "@/lib/store";

export function PremierDesk() {
  const saved = useAidyl((s) => s.pap);
  const setPap = useAidyl((s) => s.setPap);
  const navigate = useNavigate();
  const [draft, setDraft] = useState<PapBook>(saved.theme ? saved : emptyPap());
  const [savedNote, setSavedNote] = useState(false);
  const [opening, setOpening] = useState(false);

  function patch(partial: Partial<PapBook>) {
    setSavedNote(false);
    setDraft((current) => ({ ...current, ...partial }));
  }

  function save() {
    const next = clean(draft);
    setDraft(next);
    setPap(next);
    setSavedNote(true);
    return next;
  }

  function visit() {
    if (opening) return;
    save();
    setOpening(true);
    window.setTimeout(() => {
      void navigate({ to: "/pap" });
    }, 3000);
  }

  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">Premier Auto Plus</p>
      <h1 className="mt-2 font-display text-4xl md:text-5xl">Store editor</h1>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Pick a theme and the lines customers read. Saving updates the live store. Visit opens that store, with Maya on every page.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={save} className="rounded-full bg-ink px-5 py-3 text-sm text-paper">Save changes</button>
        <button type="button" onClick={visit} className="rounded-full border border-line bg-surface px-5 py-3 text-sm">Visit the store</button>
        {savedNote ? <span className="self-center text-sm text-muted">Saved. The store is using this.</span> : null}
      </div>

      <h2 className="mt-10 font-display text-3xl">Theme</h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {PAP_THEMES.map((theme) => {
          const on = draft.theme === theme.id;
          return (
            <li key={theme.id}>
              <button
                type="button"
                onClick={() => patch({ theme: theme.id })}
                className={`w-full rounded-xl border p-3 text-left ${on ? "border-brass bg-brass-soft" : "border-line bg-surface"}`}
              >
                <span className="block overflow-hidden rounded-lg" style={{ background: theme.page }}>
                  <span className="flex items-center justify-between px-3 py-3 text-white" style={{ background: theme.ink }}>
                    <span className="text-sm font-semibold">Premier Auto Plus</span>
                    <span className="rounded-full px-2 py-1 text-[10px]" style={{ background: theme.accent, color: theme.onAccent }}>Apply</span>
                  </span>
                  <span className="block px-3 py-3 text-sm" style={{ color: theme.ink }}>{draft.camryTitle || "Your vehicle line"}</span>
                </span>
                <span className="mt-3 flex gap-2">
                  {[theme.ink, theme.accent, theme.page].map((swatch) => (
                    <span key={swatch} className="size-5 rounded-full border border-line" style={{ background: swatch }} />
                  ))}
                </span>
                <span className="mt-2 block font-display text-2xl">{theme.name}</span>
                <span className="mt-1 block text-sm text-muted">{theme.note}</span>
                {on ? <span className="mt-2 block text-xs text-brass">Selected</span> : null}
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-10 font-display text-3xl">What the store says</h2>
      <form className="mt-4 grid max-w-xl gap-3" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <Field label="Phone" value={draft.phone} onChange={(phone) => patch({ phone })} />
        <Field label="City" value={draft.city} onChange={(city) => patch({ city })} />
        <Field label="Featured vehicle" value={draft.camryTitle} onChange={(camryTitle) => patch({ camryTitle })} />
        <Field label="Vehicle note" value={draft.camryNote} onChange={(camryNote) => patch({ camryNote })} />
        <Field label="Example down payment" value={String(draft.downAmount)} onChange={(value) => patch({ downAmount: Number(value.replace(/[^\d]/g, "")) || 0 })} />
        <Field label="Apply button" value={draft.applyLabel} onChange={(applyLabel) => patch({ applyLabel })} />
        <Field label="Pre-qualification headline" value={draft.prequalTitle} onChange={(prequalTitle) => patch({ prequalTitle })} />
        <Field label="Sourcing headline" value={draft.sourceTitle} onChange={(sourceTitle) => patch({ sourceTitle })} />
        <Field label="Nigeria headline" value={draft.nigeriaTitle} onChange={(nigeriaTitle) => patch({ nigeriaTitle })} />
        <Field label="Corolla example price" value={draft.corollaPrice} onChange={(corollaPrice) => patch({ corollaPrice })} />
        <Field label="Camry example price, naira" value={draft.camryPrice} onChange={(camryPrice) => patch({ camryPrice })} />
        <button className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">Save changes</button>
      </form>

      {opening ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/90 px-6 text-center text-paper">
          <div>
            <p className="font-display text-4xl">Premier Auto Plus</p>
            <p className="mt-3 text-sm text-paper/70">Opening the saved store.</p>
            <div className="mx-auto mt-6 h-1 w-48 overflow-hidden rounded-full bg-paper/20">
              <div className="h-full w-full origin-left animate-[site-open_3s_linear] bg-brass" />
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function clean(draft: PapBook): PapBook {
  const theme = PAP_THEMES.some((item) => item.id === draft.theme) ? draft.theme : "showroom";
  return {
    ...draft,
    theme: theme as PapThemeId,
    phone: draft.phone.trim() || emptyPap().phone,
    city: draft.city.trim() || emptyPap().city,
    camryTitle: draft.camryTitle.trim() || emptyPap().camryTitle,
    camryNote: draft.camryNote.trim() || emptyPap().camryNote,
    downAmount: Number.isFinite(draft.downAmount) ? draft.downAmount : 2500,
    prequalTitle: draft.prequalTitle.trim() || emptyPap().prequalTitle,
    sourceTitle: draft.sourceTitle.trim() || emptyPap().sourceTitle,
    nigeriaTitle: draft.nigeriaTitle.trim() || emptyPap().nigeriaTitle,
    corollaPrice: draft.corollaPrice.trim() || emptyPap().corollaPrice,
    camryPrice: draft.camryPrice.trim() || emptyPap().camryPrice,
    applyLabel: draft.applyLabel.trim() || "Apply now",
  };
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
    </label>
  );
}
