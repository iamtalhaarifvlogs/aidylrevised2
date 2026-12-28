import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { DESIGNS, SCENES, SITE_PAGES, experienceReport, sceneFor, themeFor, type FocusId } from "@/lib/domestic";
import { DOMESTIC_POC, type PocBrand } from "@/lib/poc-brand";
import { useAidyl } from "@/lib/store";

export function DomesticDesk({ brand = DOMESTIC_POC }: { brand?: PocBrand }) {
  const book = useAidyl((s) => (brand.id === "international" ? s.international : s.domestic));
  const setBook = useAidyl((s) => (brand.id === "international" ? s.setInternational : s.setDomestic));
  const reports = useAidyl((s) => s.reports);
  const filed = reports.filter((report) => report.title === "Public site, visitor experience").slice(0, 3);
  const live = experienceReport(book);
  const navigate = useNavigate();
  const [phone, setPhone] = useState(book.phone);
  const [email, setEmail] = useState(book.email);
  const [cities, setCities] = useState(book.cities);
  const [headline, setHeadline] = useState(book.headline);
  const [subhead, setSubhead] = useState(book.subhead);
  const [offer, setOffer] = useState(book.offer);
  const [cta, setCta] = useState(book.cta);
  const [focus, setFocus] = useState<FocusId>(book.focus);
  const [opening, setOpening] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const scene = sceneFor(focus);
  const design = DESIGNS.find((item) => item.id === book.design);

  function draft() {
    return { ...book, phone: phone.trim(), email: email.trim(), cities: cities.trim(), headline: headline.trim(), subhead: subhead.trim(), offer: offer.trim(), cta: cta.trim() || "Request a demo", focus, brand: "carshipy" as const };
  }

  function save(event?: { preventDefault: () => void }) {
    event?.preventDefault();
    setBook(draft());
    setSaved(true);
  }

  function openSite(page?: string) {
    if (opening) return;
    setBook(draft());
    setOpening(page ?? "home");
    window.setTimeout(() => {
      if (!page || page === "home") void navigate({ to: brand.publicHome });
      else void navigate({ to: brand.publicPage, params: { page } });
    }, 3000);
  }

  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">{brand.company}</p>
      <h1 className="mt-2 font-display text-4xl md:text-5xl">{brand.label}</h1>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Choose the look, the photo, and the lines a visitor reads. Opening the site holds for three seconds on the version you picked, then takes you there.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={() => openSite()} className="rounded-full bg-ink px-5 py-3 text-sm text-paper">
          Open {design?.name ?? "this"} version
        </button>
        <Link to={brand.admin} className="rounded-full border border-line bg-surface px-5 py-3 text-sm">
          Admin
        </Link>
        <Link to={brand.agents} className="rounded-full border border-line bg-surface px-5 py-3 text-sm">
          Agents
        </Link>
      </div>

      <h2 className="mt-10 font-display text-3xl">Design</h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {DESIGNS.map((item) => {
          const on = book.design === item.id;
          const theme = themeFor(item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setBook({ ...draft(), design: item.id })}
                className={`w-full rounded-xl border p-3 text-left ${on ? "border-brass bg-brass-soft" : "border-line bg-surface"}`}
              >
                <span className="block overflow-hidden rounded-lg">
                  <img src={scene.src} alt="" className="h-24 w-full object-cover" />
                  <span className={`block px-3 py-3 text-sm ${theme.hero}`}>{headline || "Your headline"}</span>
                </span>
                <span className="mt-3 block font-display text-2xl">{item.name}</span>
                <span className="mt-1 block text-sm text-muted">{item.note}</span>
                {on ? <span className="mt-2 block text-xs text-brass">Selected</span> : null}
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-10 font-display text-3xl">What visitors read</h2>
      <form className="mt-4 grid max-w-xl gap-3" onSubmit={save}>
        <label className="text-sm">Headline
          <input value={headline} onChange={(e) => { setHeadline(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <label className="text-sm">Supporting line
          <textarea value={subhead} onChange={(e) => { setSubhead(e.target.value); setSaved(false); }} rows={3} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <label className="text-sm">Offer beside the car
          <input value={offer} onChange={(e) => { setOffer(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <label className="text-sm">Main button
          <input value={cta} onChange={(e) => { setCta(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <fieldset>
          <legend className="text-sm">Hero photo</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(Object.keys(SCENES) as FocusId[]).map((id) => (
              <button key={id} type="button" onClick={() => { setFocus(id); setSaved(false); }} className={`overflow-hidden rounded-lg border text-left ${focus === id ? "border-brass" : "border-line"}`}>
                <img src={SCENES[id].src} alt={SCENES[id].alt} className="h-20 w-full object-cover" />
                <span className="block px-2 py-1 text-xs">{SCENES[id].label}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <label className="text-sm">Phone
          <input value={phone} onChange={(e) => { setPhone(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <label className="text-sm">Email
          <input value={email} onChange={(e) => { setEmail(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <label className="text-sm">Cities
          <input value={cities} onChange={(e) => { setCities(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2" />
        </label>
        <div className="flex items-center gap-3">
          <button className="w-fit rounded-full bg-ink px-4 py-2 text-sm text-paper">Save this version</button>
          {saved ? <span className="text-sm text-muted">Saved.</span> : null}
        </div>
      </form>

      <h2 className="mt-10 font-display text-3xl">Pages</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {SITE_PAGES.map((page) => (
          <li key={page.id}>
            <button type="button" onClick={() => openSite(page.id)} className="rounded-full border border-line bg-surface px-3 py-1 text-sm">
              {page.label}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Opening any page holds for three seconds, then lands on that page in the version you selected.</p>

      <h2 className="mt-10 font-display text-3xl">Maya's read</h2>
      <p className="mt-3 max-w-2xl text-sm">{live.summary}</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-xs text-muted">
            <tr><th className="py-2 pr-3">When</th><th className="pr-3">Event</th><th className="pr-3">Page</th><th>Detail</th></tr>
          </thead>
          <tbody>
            {live.rows.length ? live.rows.map((row, index) => (
              <tr key={`${row[0]}-${index}`} className="border-t border-line">
                {row.map((cell) => <td key={cell} className="py-2 pr-3 align-top">{cell}</td>)}
              </tr>
            )) : (
              <tr><td colSpan={4} className="py-3 text-muted">No visits yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {filed.length ? (
        <p className="mt-4 text-sm text-muted">{filed.length} archived after a real request. They are also under Reports.</p>
      ) : null}

      {opening ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink text-paper">
          <div className="w-[min(40rem,calc(100%-2rem))] overflow-hidden rounded-3xl bg-black/40">
            <img src={scene.src} alt={scene.alt} className="h-56 w-full object-cover" />
            <div className="px-8 py-8">
              <p className="text-xs tracking-[0.2em] text-brass uppercase">{design?.name}</p>
              <h2 className="mt-2 font-display text-4xl">{headline || "Carshipy"}</h2>
              <p className="mt-3 max-w-md text-sm text-paper/75">Opening the version you selected.</p>
              <div className="mt-6 h-1 overflow-hidden rounded-full bg-white/15">
                <div className="h-full bg-brass" style={{ animation: "site-open 3s linear forwards" }} />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}