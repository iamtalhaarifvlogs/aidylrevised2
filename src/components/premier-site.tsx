import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { filePapRequest, type PapKind } from "@/lib/pap";
import { papMayaReply, papTheme } from "@/lib/pap-theme";
import { postMaya } from "@/lib/maya-callback";
import { useAidyl } from "@/lib/store";
import { uid } from "@/lib/utils";

type Screen = "home" | "finance" | "vehicles" | "nigeria" | "trade" | "source" | "done";

type Draft = {
  name: string;
  phone: string;
  email: string;
  zip: string;
  residence: string;
  employment: string;
  vehicleType: string;
  make: string;
  model: string;
  yearFrom: string;
  yearTo: string;
  monthly: number;
  down: number;
  mileage: string;
  prefs: string[];
  income: string;
  duration: string;
  credit: string;
  notes: string;
  consent: boolean;
  tradeYear: string;
  tradeMiles: string;
  tradeCondition: string;
  nigeriaCity: string;
  nigeriaVehicle: string;
};

const EMPTY: Draft = {
  name: "",
  phone: "",
  email: "",
  zip: "",
  residence: "",
  employment: "",
  vehicleType: "Car",
  make: "Toyota",
  model: "Camry",
  yearFrom: "2017",
  yearTo: "2022",
  monthly: 500,
  down: 2500,
  mileage: "Under 100,000 miles",
  prefs: ["Fuel efficient"],
  income: "",
  duration: "",
  credit: "",
  notes: "",
  consent: false,
  tradeYear: "2018",
  tradeMiles: "",
  tradeCondition: "Good",
  nigeriaCity: "Lagos",
  nigeriaVehicle: "Toyota Camry",
};

const MAKES: Record<string, string[]> = {
  Toyota: ["Camry", "Corolla", "RAV4", "Highlander", "Tacoma"],
  Honda: ["Accord", "Civic", "CR-V", "Pilot"],
  Ford: ["F-150", "Escape", "Explorer", "Fusion"],
  Chevrolet: ["Malibu", "Equinox", "Silverado", "Tahoe"],
  Nissan: ["Altima", "Rogue", "Sentra", "Pathfinder"],
  Hyundai: ["Elantra", "Sonata", "Tucson", "Santa Fe"],
};

const YEARS = ["2015", "2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025"];
const TYPES = ["Car", "SUV", "Truck", "Van"];
const PREFS = ["Fuel efficient", "Backup camera", "Bluetooth", "All-wheel drive"];

const money = (n: number) => n.toLocaleString("en-US");

export function PremierSite() {
  const book = useAidyl((s) => s.pap);
  const theme = papTheme(book.theme);
  const [screen, setScreen] = useState<Screen>("home");
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, down: book.downAmount });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [leadId, setLeadId] = useState("");
  const [doneKind, setDoneKind] = useState<PapKind>("finance");

  useEffect(() => {
    if (document.getElementById("pap-font")) return;
    const link = document.createElement("link");
    link.id = "pap-font";
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(link);
  }, []);

  function go(next: Screen) {
    setError("");
    setScreen(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function patch(partial: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  function startFinance(partial?: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...partial }));
    setStep(1);
    setError("");
    go("finance");
  }

  async function send(kind: PapKind, note: string, vehicle: string, budget = "", downPayment = "") {
    setBusy(true);
    setError("");
    try {
      const id = await filePapRequest({
        kind,
        name: draft.name,
        email: draft.email,
        phone: draft.phone,
        location: kind === "nigeria" ? `${draft.nigeriaCity}, Nigeria` : `ZIP ${draft.zip}`,
        vehicle,
        budget,
        downPayment,
        credit: kind === "finance" ? `Self-reported: ${draft.credit || "not given"}` : "",
        note,
      });
      setLeadId(id);
      setDoneKind(kind);
      setScreen("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request did not go through.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="min-h-screen bg-[var(--pap-page)] pb-28 text-[var(--pap-ink)]"
      style={{
        fontFamily: "Montserrat, Outfit, sans-serif",
        ["--pap-ink" as string]: theme.ink,
        ["--pap-accent" as string]: theme.accent,
        ["--pap-page" as string]: theme.page,
        ["--pap-muted" as string]: theme.muted,
        ["--pap-on" as string]: theme.onAccent,
      }}
    >
      {screen === "finance" ? <FinanceBar /> : <StoreBar screen={screen} go={go} />}
      {screen === "home" ? <Home go={go} startFinance={startFinance} /> : null}
      {screen === "vehicles" ? <Vehicles startFinance={startFinance} go={go} /> : null}
      {screen === "nigeria" ? <Nigeria draft={draft} patch={patch} busy={busy} error={error} send={send} /> : null}
      {screen === "trade" ? <Trade draft={draft} patch={patch} busy={busy} error={error} send={send} /> : null}
      {screen === "source" ? <Source draft={draft} patch={patch} busy={busy} error={error} send={send} /> : null}
      {screen === "finance" ? (
        <FinanceWizard
          step={step}
          setStep={setStep}
          draft={draft}
          patch={patch}
          error={error}
          setError={setError}
          busy={busy}
          send={send}
        />
      ) : null}
      {screen === "done" ? <Done kind={doneKind} leadId={leadId} go={go} /> : null}
      {busy ? <Loader /> : null}
      <PapMaya />
    </div>
  );
}

function Mark({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <div className={light ? "text-white" : "text-[var(--pap-ink)]"}>
      <svg viewBox="0 0 220 22" className={compact ? "h-3 w-28" : "mb-0.5 h-4 w-40"} aria-hidden>
        <path d="M6 16c46-14 162-14 208 0" fill="none" stroke="var(--pap-accent)" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <p className={`font-extrabold leading-none tracking-tight ${compact ? "text-sm" : "text-[1.65rem]"}`}>PREMIER</p>
      <p className={`font-extrabold leading-none tracking-tight ${compact ? "text-sm" : "text-2xl"}`}>
        AUTO <span className="text-[var(--pap-accent)]">PLUS</span>
      </p>
      <p className={`mt-1 tracking-wide ${compact ? "text-[8px]" : "text-[10px]"} ${light ? "text-white/80" : "text-[var(--pap-muted)]"}`}>
        Powered by <span className="italic">Carshipy</span>
      </p>
    </div>
  );
}

function StoreBar({ screen, go }: { screen: Screen; go: (s: Screen) => void }) {
  const links: { id: Screen; label: string }[] = [
    { id: "vehicles", label: "Used cars" },
    { id: "finance", label: "Financing" },
    { id: "trade", label: "Trade-ins" },
  ];
  return (
    <header className="relative overflow-hidden bg-[var(--pap-ink)] text-white">
      <div className="absolute top-0 -left-6 h-full w-24 -skew-x-12 bg-[var(--pap-accent)]" />
      <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-6 px-4 py-5 md:px-6">
        <button type="button" onClick={() => go("home")} className="text-left">
          <Mark light />
        </button>
        <nav className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold tracking-[0.16em] uppercase">
          {links.map((link) => (
            <button key={link.id} type="button" onClick={() => (link.id === "finance" ? go("finance") : go(link.id))} className={screen === link.id ? "text-white" : "text-white/75"}>
              {link.label}
            </button>
          ))}
          <button type="button" onClick={() => go("nigeria")} className="rounded-full bg-[var(--pap-accent)] px-4 py-2 text-[11px] tracking-wide">
            Nigeria
          </button>
        </nav>
      </div>
    </header>
  );
}

function FinanceBar() {
  return (
    <header className="relative overflow-hidden bg-[var(--pap-ink)] text-white">
      <div className="absolute top-0 -left-6 h-full w-16 -skew-x-12 bg-[var(--pap-accent)]" />
      <div className="relative mx-auto flex max-w-6xl items-center gap-4 px-4 py-4 md:px-6">
        <Mark light compact />
        <div className="hidden h-10 w-px bg-white/25 sm:block" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold md:text-3xl">Finance First Application</h1>
          <p className="text-xs text-white/75 md:text-sm">Let’s get you pre-qualified, then we’ll find the right vehicle for you.</p>
        </div>
        <p className="hidden text-right text-xs leading-tight sm:block">
          <span className="block font-bold">Secure & private</span>
          <span className="text-white/70">Used only for this request</span>
        </p>
      </div>
    </header>
  );
}

function Home({ go, startFinance }: { go: (s: Screen) => void; startFinance: (p?: Partial<Draft>) => void }) {
  const book = useAidyl((s) => s.pap);
  return (
    <main>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-6 md:grid-cols-3 md:px-6">
        <article className="overflow-hidden rounded-2xl bg-[var(--pap-ink)] text-white shadow-lg">
          <div className="flex items-start justify-between gap-3 p-4">
            <Mark light compact />
            <p className="rounded-md bg-[var(--pap-accent)] px-3 py-2 text-right text-xs font-extrabold leading-tight text-[var(--pap-on)]">
              FINANCE
              <br />
              TODAY
            </p>
          </div>
          <img src="/site/pap/camry.jpg" alt="Silver sedan on a coastal road" className="h-40 w-full object-cover" />
          <div className="p-4">
            <h2 className="text-2xl font-extrabold">{book.camryTitle}</h2>
            <p className="mt-1 text-xs text-white/70">{book.camryNote}</p>
            <p className="mt-3 text-3xl font-extrabold text-white">
              As low as <span className="text-white/80">${money(book.downAmount)}</span> down
            </p>
            <p className="mt-1 text-[11px] text-white/60">An example preference. A lender has not priced this car.</p>
            <p className="mt-3 text-xs text-white/80">{book.phone} · {book.city}</p>
            <button type="button" onClick={() => startFinance({ make: "Toyota", model: "Camry", vehicleType: "Car", down: book.downAmount })} className="mt-4 w-full rounded-full bg-[var(--pap-accent)] py-3 text-sm font-bold text-[var(--pap-on)]">
              {book.applyLabel}
            </button>
          </div>
        </article>
        <article className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-lg">
          <div>
            <Mark compact />
            <h2 className="mt-4 text-3xl font-extrabold leading-none">{book.prequalTitle}</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {["No obligation", "A few minutes", "No credit pull on this form", "We have not called a lender"].map((line) => (
                <li key={line} className="flex gap-2">
                  <span className="text-[var(--pap-accent)]">✓</span>
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <button type="button" onClick={() => startFinance()} className="mt-6 rounded-full bg-[var(--pap-accent)] py-3 text-sm font-bold text-white">
            Check your options
          </button>
        </article>
        <article className="overflow-hidden rounded-2xl bg-white shadow-lg">
          <div className="relative h-48">
            <img src="/site/pap/carrier.jpg" alt="A carrier moving cars on the highway" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--pap-ink)] via-[var(--pap-ink)]/20 to-transparent" />
          </div>
          <div className="p-5">
            <h2 className="text-2xl font-extrabold leading-tight">{book.sourceTitle}</h2>
            <p className="mt-1 text-sm text-[var(--pap-muted)]">We can source it. Auction or dealer. Then delivery, or a ship.</p>
            <ul className="mt-3 space-y-1 text-sm">
              {["Find the right vehicle", "Auction and dealer sourcing", "Domestic delivery or export"].map((line) => (
                <li key={line}>✓ {line}</li>
              ))}
            </ul>
            <button type="button" onClick={() => go("source")} className="mt-4 w-full rounded-full bg-[var(--pap-accent)] py-3 text-sm font-bold text-white">
              Request a vehicle
            </button>
          </div>
        </article>
      </section>
      <NigeriaBanner go={go} />
    </main>
  );
}

function NigeriaBanner({ go }: { go: (s: Screen) => void }) {
  const book = useAidyl((s) => s.pap);
  return (
    <section className="mx-auto mb-10 max-w-6xl overflow-hidden rounded-3xl bg-[var(--pap-ink)] text-white md:mx-6">
      <div className="grid items-center gap-6 px-6 py-8 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] uppercase opacity-80">Cash sales in naira</p>
          <h2 className="mt-2 text-4xl font-extrabold leading-none">{book.nigeriaTitle}</h2>
          <p className="mt-3 text-sm text-white/75">Choose a car. Pay in naira after a person confirms the amount. Receive it in Lagos. Nothing is booked from this page.</p>
          <button type="button" onClick={() => go("nigeria")} className="mt-5 rounded-full bg-[var(--pap-accent)] px-5 py-3 text-sm font-bold">
            Browse available examples
          </button>
        </div>
        <img src="/site/pap/ship.jpg" alt="A vehicle ship at a port with a sedan on the quay" className="h-56 w-full rounded-2xl object-cover" />
      </div>
    </section>
  );
}

function Vehicles({ startFinance, go }: { startFinance: (p?: Partial<Draft>) => void; go: (s: Screen) => void }) {
  const book = useAidyl((s) => s.pap);
  return (
    <main className="mx-auto grid max-w-6xl gap-4 px-4 py-8 md:grid-cols-2 md:px-6">
      <VehicleCard
        image="/site/pap/camry.jpg"
        title="Toyota Camry"
        meta={book.camryNote}
        price={`As low as $${money(book.downAmount)} down`}
        note="Financing example. A lender has not answered."
        action={book.applyLabel}
        onClick={() => startFinance({ make: "Toyota", model: "Camry", vehicleType: "Car", down: book.downAmount })}
      />
      <VehicleCard
        image="/site/pap/corolla.jpg"
        title="Toyota Corolla"
        meta="Shown as a Nigeria cash example"
        price={`${book.corollaPrice} example`}
        note="Includes a shipping estimate. Confirmed before you pay."
        action="Ask about Lagos"
        onClick={() => go("nigeria")}
      />
    </main>
  );
}

function VehicleCard({ image, title, meta, price, note, action, onClick }: { image: string; title: string; meta: string; price: string; note: string; action: string; onClick: () => void }) {
  return (
    <article className="overflow-hidden rounded-3xl bg-[var(--pap-ink)] text-white">
      <div className="p-5">
        <Mark light compact />
        <h2 className="mt-4 text-3xl font-extrabold">{title}</h2>
        <p className="text-sm text-white/70">{meta}</p>
      </div>
      <img src={image} alt="" className="h-56 w-full object-cover" />
      <div className="p-5">
        <p className="inline-block rounded-lg bg-[var(--pap-accent)] px-3 py-2 text-lg font-extrabold">{price}</p>
        <p className="mt-2 text-xs text-white/70">{note}</p>
        <button type="button" onClick={onClick} className="mt-4 rounded-full bg-white px-5 py-3 text-sm font-bold text-[var(--pap-ink)]">
          {action}
        </button>
      </div>
    </article>
  );
}

function FinanceWizard({
  step,
  setStep,
  draft,
  patch,
  error,
  setError,
  busy,
  send,
}: {
  step: number;
  setStep: (n: number) => void;
  draft: Draft;
  patch: (p: Partial<Draft>) => void;
  error: string;
  setError: (s: string) => void;
  busy: boolean;
  send: (kind: PapKind, note: string, vehicle: string, budget?: string, down?: string) => Promise<void>;
}) {
  const steps = ["Your Information", "Vehicle Preferences", "Financing Details", "Review & Submit"];

  function next() {
    const problem = validate(step, draft);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setStep(Math.min(4, step + 1));
  }

  async function submit() {
    if (!draft.consent) {
      setError("Confirm the information before sending.");
      return;
    }
    const vehicle = `${draft.yearFrom}–${draft.yearTo} ${draft.make} ${draft.model} (${draft.vehicleType})`;
    const note = [
      `Residence ${draft.residence}. Employment ${draft.employment}, ${draft.duration}.`,
      `Income ${draft.income}. Mileage ${draft.mileage}.`,
      draft.prefs.length ? `Preferences: ${draft.prefs.join(", ")}.` : "",
      draft.notes,
    ]
      .filter(Boolean)
      .join(" ");
    await send("finance", note, vehicle, `$${money(draft.monthly)} / month`, `$${money(draft.down)}`);
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[240px_1fr] md:px-6">
      <aside className="overflow-hidden rounded-3xl bg-[var(--pap-ink)] text-white">
        <div className="p-5">
          <h2 className="text-3xl font-extrabold leading-none">Finance first. Vehicle second.</h2>
          <div className="mt-2 h-1 w-16 bg-[var(--pap-accent)]" />
          <ul className="mt-5 space-y-2 text-sm">
            {["Get pre-qualified", "See your options", "We source the right vehicle", "Buy, trade, or upgrade"].map((line) => (
              <li key={line}>✓ {line}</li>
            ))}
          </ul>
        </div>
        <img src="/site/pap/sedan.jpg" alt="Silver sedan" className="h-48 w-full object-cover" />
      </aside>
      <section className="rounded-3xl bg-white p-5 shadow-sm md:p-7">
        <ol className="flex flex-wrap items-center gap-2 text-xs font-semibold md:text-sm">
          {steps.map((label, index) => {
            const n = index + 1;
            const on = n === step;
            const done = n < step;
            return (
              <li key={label} className="flex items-center gap-2">
                <button type="button" onClick={() => n < step && setStep(n)} className={`grid size-7 place-items-center rounded-full ${done ? "bg-emerald-600 text-white" : on ? "bg-[var(--pap-accent)] text-white" : "bg-slate-200 text-slate-500"}`}>
                  {done ? "✓" : n}
                </button>
                <span className={on ? "text-[var(--pap-accent)] underline decoration-[var(--pap-accent)] underline-offset-4" : "text-slate-500"}>{label}</span>
                {n < 4 ? <span className="hidden text-slate-300 sm:inline">—</span> : null}
              </li>
            );
          })}
        </ol>

        {step === 1 ? <StepAbout draft={draft} patch={patch} /> : null}
        {step === 2 ? <StepVehicle draft={draft} patch={patch} /> : null}
        {step === 3 ? <StepMoney draft={draft} patch={patch} /> : null}
        {step === 4 ? <StepReview draft={draft} patch={patch} edit={setStep} /> : null}
        {error ? <p className="mt-4 text-sm text-[var(--pap-accent)]">{error}</p> : null}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => (step === 1 ? setStep(1) : setStep(step - 1))} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold" disabled={step === 1}>
            Back
          </button>
          {step < 4 ? (
            <button type="button" onClick={next} className="rounded-xl bg-[var(--pap-accent)] px-5 py-3 text-sm font-bold text-white">
              {step === 1 ? "Continue to vehicle preferences" : step === 2 ? "Continue to financing details" : "Review and submit"}
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => void submit()} className="rounded-xl bg-[var(--pap-accent)] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
              Submit for pre-qualification
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

function StepAbout({ draft, patch }: { draft: Draft; patch: (p: Partial<Draft>) => void }) {
  return (
    <div className="mt-6">
      <h3 className="text-3xl font-extrabold">Step 1: Tell us about yourself</h3>
      <p className="mt-1 text-sm text-[var(--pap-muted)]">This takes a few minutes. It does not check your credit.</p>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Field label="Full name" value={draft.name} onChange={(name) => patch({ name })} placeholder="Enter your full name" />
        <Field label="Phone number" value={draft.phone} onChange={(phone) => patch({ phone })} placeholder="(xxx) xxx-xxxx" />
        <Field label="Email address" value={draft.email} onChange={(email) => patch({ email })} placeholder="you@example.com" />
        <Field label="ZIP code" value={draft.zip} onChange={(zip) => patch({ zip })} placeholder="5-digit ZIP" />
        <Select label="Residence status" value={draft.residence} onChange={(residence) => patch({ residence })} options={["Own", "Rent", "Family", "Other"]} />
        <Select label="Employment status" value={draft.employment} onChange={(employment) => patch({ employment })} options={["Employed", "Self-employed", "Retired", "Other"]} />
      </div>
      <p className="mt-4 rounded-xl bg-slate-50 px-3 py-3 text-xs text-[var(--pap-muted)]">By continuing, you agree we may contact you about this request and a vehicle. This is not a credit application.</p>
    </div>
  );
}

function StepVehicle({ draft, patch }: { draft: Draft; patch: (p: Partial<Draft>) => void }) {
  const models = MAKES[draft.make] ?? [];
  return (
    <div className="mt-6">
      <h3 className="text-3xl font-extrabold">Step 2: Vehicle preferences</h3>
      <p className="mt-1 text-sm text-[var(--pap-muted)]">Tell us what you’re looking for. The car can change after a person reviews this. Nothing is reserved.</p>
      <p className="mt-4 text-sm font-semibold">Vehicle type</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {TYPES.map((type) => (
          <button key={type} type="button" onClick={() => patch({ vehicleType: type })} className={`rounded-xl border px-2 py-3 text-sm font-semibold ${draft.vehicleType === type ? "border-[var(--pap-accent)] text-[var(--pap-accent)]" : "border-slate-200"}`}>
            {type}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Select
          label="Make"
          value={draft.make}
          onChange={(make) => patch({ make, model: (MAKES[make] ?? [""])[0] })}
          options={Object.keys(MAKES)}
        />
        <Select label="Model" value={draft.model} onChange={(model) => patch({ model })} options={models} />
        <Select label="Year from" value={draft.yearFrom} onChange={(yearFrom) => patch({ yearFrom })} options={YEARS} />
        <Select label="Year to" value={draft.yearTo} onChange={(yearTo) => patch({ yearTo })} options={YEARS} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-semibold">
          Max monthly payment
          <span className="mt-2 block font-normal text-[var(--pap-muted)]">${money(draft.monthly)} / month</span>
          <input type="range" min={200} max={1500} step={50} value={draft.monthly} onChange={(e) => patch({ monthly: Number(e.target.value) })} className="mt-2 w-full accent-[var(--pap-accent)]" />
        </label>
        <label className="text-sm font-semibold">
          Your down payment
          <span className="mt-2 block font-normal text-[var(--pap-muted)]">${money(draft.down)}</span>
          <input type="range" min={0} max={10000} step={100} value={draft.down} onChange={(e) => patch({ down: Number(e.target.value) })} className="mt-2 w-full accent-[var(--pap-accent)]" />
        </label>
      </div>
      <div className="mt-4">
        <Select label="Preferred mileage" value={draft.mileage} onChange={(mileage) => patch({ mileage })} options={["Under 50,000 miles", "Under 75,000 miles", "Under 100,000 miles", "Under 150,000 miles"]} />
      </div>
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">Other preferences</legend>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          {PREFS.map((pref) => (
            <label key={pref} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.prefs.includes(pref)}
                onChange={() => patch({ prefs: draft.prefs.includes(pref) ? draft.prefs.filter((item) => item !== pref) : [...draft.prefs, pref] })}
                className="accent-[var(--pap-accent)]"
              />
              {pref}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function StepMoney({ draft, patch }: { draft: Draft; patch: (p: Partial<Draft>) => void }) {
  return (
    <div className="mt-6">
      <h3 className="text-3xl font-extrabold">Step 3: Financing details</h3>
      <p className="mt-1 text-sm text-[var(--pap-muted)]">These are estimates you type. We do not pull a credit report.</p>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Select label="Estimated annual income" value={draft.income} onChange={(income) => patch({ income })} options={["Under $30,000", "$30,000 – $49,999", "$50,000 – $74,999", "$75,000 – $99,999", "$100,000 or more"]} />
        <Select label="Employment duration" value={draft.duration} onChange={(duration) => patch({ duration })} options={["Under 1 year", "1–2 years", "3+ years"]} />
        <Select label="Credit profile, your estimate" value={draft.credit} onChange={(credit) => patch({ credit })} options={["Excellent (720+)", "Good (660 – 719)", "Fair (600 – 659)", "Below 600", "I don't know"]} />
        <label className="text-sm font-semibold">
          Preferred down payment
          <input className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal" value={`$${money(draft.down)}`} readOnly />
        </label>
      </div>
      <label className="mt-4 block text-sm font-semibold">
        Additional notes
        <textarea value={draft.notes} onChange={(e) => patch({ notes: e.target.value })} rows={3} placeholder="Timing, must-have features, or a question." className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal" />
      </label>
      <p className="mt-4 rounded-xl bg-slate-50 px-3 py-3 text-xs text-[var(--pap-muted)]">This is not a credit application. A person uses it to talk with you, then a lender if you both want that. No lender is contacted when you submit.</p>
    </div>
  );
}

function StepReview({ draft, patch, edit }: { draft: Draft; patch: (p: Partial<Draft>) => void; edit: (n: number) => void }) {
  return (
    <div className="mt-6">
      <h3 className="text-3xl font-extrabold">Step 4: Review and submit</h3>
      <p className="mt-1 text-sm text-[var(--pap-muted)]">Check it. Sending this does not pre-qualify you. It asks Premier Auto Plus to start.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Review title="Your information" onEdit={() => edit(1)} lines={[draft.name, draft.email, draft.phone, `ZIP ${draft.zip}`, draft.residence, draft.employment]} />
        <Review title="Vehicle preferences" onEdit={() => edit(2)} lines={[draft.vehicleType, `${draft.make} ${draft.model}`, `${draft.yearFrom} – ${draft.yearTo}`, draft.mileage, draft.prefs.join(", ") || "No extra preferences"]} />
        <Review title="Financing details" onEdit={() => edit(3)} lines={[draft.income, draft.duration, draft.credit, `$${money(draft.down)} down`, `$${money(draft.monthly)} / month`]} />
        <Review title="Notes" onEdit={() => edit(3)} lines={[draft.notes || "No additional notes."]} />
      </div>
      <label className="mt-4 flex gap-3 rounded-xl bg-slate-50 p-3 text-sm">
        <input type="checkbox" checked={draft.consent} onChange={(e) => patch({ consent: e.target.checked })} className="mt-1 accent-[var(--pap-accent)]" />
        <span>I confirm this is accurate and Premier Auto Plus may contact me. I understand this is not a lender decision.</span>
      </label>
    </div>
  );
}

function Review({ title, lines, onEdit }: { title: string; lines: string[]; onEdit: () => void }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4 text-sm">
      <div className="flex items-center justify-between">
        <p className="font-bold">{title}</p>
        <button type="button" onClick={onEdit} className="text-xs font-semibold text-[#2456c5]">
          Edit
        </button>
      </div>
      {lines.map((line) => (
        <p key={line} className="mt-1 text-[#334155]">
          {line}
        </p>
      ))}
    </div>
  );
}

function Nigeria({ draft, patch, busy, error, send }: { draft: Draft; patch: (p: Partial<Draft>) => void; busy: boolean; error: string; send: (kind: PapKind, note: string, vehicle: string) => Promise<void> }) {
  const book = useAidyl((s) => s.pap);
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <section className="grid items-center gap-6 overflow-hidden rounded-3xl bg-[var(--pap-ink)] p-6 text-white md:grid-cols-2">
        <div>
          <Mark light />
          <h2 className="mt-4 text-4xl font-extrabold leading-none">{book.nigeriaTitle}</h2>
          <p className="mt-3 inline-block bg-[var(--pap-accent)] px-3 py-1 text-sm font-extrabold">Cash sales in naira</p>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs">
            {["Choose your vehicle", "We ship to Lagos", "Receive your car"].map((line, index) => (
              <p key={line}>
                <span className="block text-lg font-extrabold text-[#7CFF6B]">{index + 1}</span>
                {line}
              </p>
            ))}
          </div>
        </div>
        <img src="/site/pap/ship.jpg" alt="A vehicle ship beside a sedan" className="h-64 w-full rounded-2xl object-cover" />
      </section>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {[
          ["Toyota Corolla", book.corollaPrice, "/site/pap/corolla.jpg"],
          ["Toyota Camry", book.camryPrice, "/site/pap/camry.jpg"],
        ].map(([title, price, image]) => (
          <article key={title} className="overflow-hidden rounded-3xl bg-[var(--pap-ink)] text-white">
            <img src={image} alt="" className="h-48 w-full object-cover" />
            <div className="p-5">
              <h3 className="text-2xl font-extrabold">{title}</h3>
              <p className="text-sm text-white/70">U.S. spec · example · not reserved</p>
              <p className="mt-3 inline-block rounded-lg bg-[var(--pap-accent)] px-3 py-2 font-extrabold">{price} including a shipping estimate</p>
            </div>
          </article>
        ))}
      </div>
      <form
        className="mt-4 rounded-3xl bg-white p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void send("nigeria", `Cash inquiry for ${draft.nigeriaVehicle}. Example naira price only.`, draft.nigeriaVehicle);
        }}
      >
        <h3 className="text-2xl font-extrabold">Get started</h3>
        <p className="mt-1 text-sm text-[var(--pap-muted)]">A person confirms the car and the naira amount before any payment.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Full name" value={draft.name} onChange={(name) => patch({ name })} />
          <Field label="Phone" value={draft.phone} onChange={(phone) => patch({ phone })} />
          <Field label="Email" value={draft.email} onChange={(email) => patch({ email })} />
          <Select label="Vehicle" value={draft.nigeriaVehicle} onChange={(nigeriaVehicle) => patch({ nigeriaVehicle })} options={["Toyota Corolla", "Toyota Camry", "Something else"]} />
          <Select label="City" value={draft.nigeriaCity} onChange={(nigeriaCity) => patch({ nigeriaCity })} options={["Lagos", "Abuja", "Port Harcourt", "Other"]} />
        </div>
        {error ? <p className="mt-3 text-sm text-[var(--pap-accent)]">{error}</p> : null}
        <button disabled={busy} className="mt-4 rounded-full bg-[var(--pap-accent)] px-5 py-3 text-sm font-bold text-white">
          Get started today
        </button>
      </form>
    </main>
  );
}

function Trade({ draft, patch, busy, error, send }: { draft: Draft; patch: (p: Partial<Draft>) => void; busy: boolean; error: string; send: (kind: PapKind, note: string, vehicle: string) => Promise<void> }) {
  return (
    <FormShell
      title="Trade-in"
      lede="Tell us what you drive. A person calls before anyone talks numbers. This is not an offer."
      error={error}
      busy={busy}
      action="Send the trade-in"
      onSubmit={() => void send("trade", `${draft.tradeYear} ${draft.make} ${draft.model}, ${draft.tradeMiles} miles, ${draft.tradeCondition}.`, `${draft.tradeYear} ${draft.make} ${draft.model}`)}
    >
      <Field label="Your name" value={draft.name} onChange={(name) => patch({ name })} />
      <Field label="Phone" value={draft.phone} onChange={(phone) => patch({ phone })} />
      <Field label="ZIP" value={draft.zip} onChange={(zip) => patch({ zip })} />
      <Select label="Year" value={draft.tradeYear} onChange={(tradeYear) => patch({ tradeYear })} options={YEARS} />
      <Select label="Make" value={draft.make} onChange={(make) => patch({ make, model: (MAKES[make] ?? [""])[0] })} options={Object.keys(MAKES)} />
      <Select label="Model" value={draft.model} onChange={(model) => patch({ model })} options={MAKES[draft.make] ?? []} />
      <Field label="Mileage" value={draft.tradeMiles} onChange={(tradeMiles) => patch({ tradeMiles })} placeholder="82000" />
      <Select label="Condition" value={draft.tradeCondition} onChange={(tradeCondition) => patch({ tradeCondition })} options={["Excellent", "Good", "Fair", "Needs work"]} />
    </FormShell>
  );
}

function Source({ draft, patch, busy, error, send }: { draft: Draft; patch: (p: Partial<Draft>) => void; busy: boolean; error: string; send: (kind: PapKind, note: string, vehicle: string, budget?: string, down?: string) => Promise<void> }) {
  return (
    <FormShell
      title="Request a vehicle"
      lede="Name the car. We look after you send this. It is not sourced yet, and it is not held."
      error={error}
      busy={busy}
      action="Request this vehicle"
      onSubmit={() => void send("source", draft.notes, `${draft.yearFrom}–${draft.yearTo} ${draft.make} ${draft.model}`, "", `$${money(draft.down)}`)}
    >
      <Field label="Your name" value={draft.name} onChange={(name) => patch({ name })} />
      <Field label="Phone" value={draft.phone} onChange={(phone) => patch({ phone })} />
      <Field label="Email" value={draft.email} onChange={(email) => patch({ email })} />
      <Field label="ZIP" value={draft.zip} onChange={(zip) => patch({ zip })} />
      <Select label="Make" value={draft.make} onChange={(make) => patch({ make, model: (MAKES[make] ?? [""])[0] })} options={Object.keys(MAKES)} />
      <Select label="Model" value={draft.model} onChange={(model) => patch({ model })} options={MAKES[draft.make] ?? []} />
      <Select label="Year from" value={draft.yearFrom} onChange={(yearFrom) => patch({ yearFrom })} options={YEARS} />
      <Select label="Year to" value={draft.yearTo} onChange={(yearTo) => patch({ yearTo })} options={YEARS} />
      <Field label="Notes" value={draft.notes} onChange={(notes) => patch({ notes })} placeholder="Color, miles, must-haves" />
    </FormShell>
  );
}

function FormShell({ title, lede, error, busy, action, onSubmit, children }: { title: string; lede: string; error: string; busy: boolean; action: string; onSubmit: () => void; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <form
        className="rounded-3xl bg-white p-6"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <h2 className="text-3xl font-extrabold">{title}</h2>
        <p className="mt-2 text-sm text-[var(--pap-muted)]">{lede}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2">{children}</div>
        {error ? <p className="mt-3 text-sm text-[var(--pap-accent)]">{error}</p> : null}
        <button disabled={busy} className="mt-5 rounded-full bg-[var(--pap-accent)] px-5 py-3 text-sm font-bold text-white">
          {action}
        </button>
      </form>
    </main>
  );
}

function Done({ kind, leadId, go }: { kind: PapKind; leadId: string; go: (s: Screen) => void }) {
  const line =
    kind === "finance"
      ? "We have your Finance First request. This is not a pre-qualification and not a lender decision. A person from Premier Auto Plus will call."
      : "We have your request. A person will call before anything is priced, sourced, or shipped.";
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="text-xs font-bold tracking-[0.18em] text-[var(--pap-accent)] uppercase">Premier Auto Plus</p>
      <h2 className="mt-3 text-4xl font-extrabold">Request received</h2>
      <p className="mt-4 text-sm leading-relaxed text-[#334155]">{line}</p>
      {leadId ? <p className="mt-3 text-xs text-[var(--pap-muted)]">Reference {leadId}</p> : null}
      <button type="button" onClick={() => go("home")} className="mt-6 rounded-full bg-[var(--pap-ink)] px-5 py-3 text-sm font-bold text-white">
        Back to the store
      </button>
    </main>
  );
}

function Loader() {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[color-mix(in_srgb,var(--pap-ink)_82%,transparent)] text-white">
      <div className="text-center">
        <p className="text-2xl font-extrabold">Sending your request</p>
        <p className="mt-2 text-sm text-white/70">Nothing is sent to a lender.</p>
      </div>
    </div>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function PapMaya() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [lines, setLines] = useState<{ id: string; who: "maya" | "you"; text: string }[]>([
    { id: "hello", who: "maya", text: "Hi, this is Maya at Premier Auto Plus. What can I help you with?" },
  ]);
  const scroller = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const topic = useRef("");
  const sessionId = useRef("");
  const callback = useRef(false);
  const book = useAidyl((s) => s.pap);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [lines, typing, open]);

  async function reveal(reply: string) {
    setTyping(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await wait(reduced ? 280 : 1800 + Math.min(reply.length * 12, 1400));
    setTyping(false);
    const id = uid("maya");
    if (reduced) {
      setLines((curr) => [...curr, { id, who: "maya", text: reply }]);
      busy.current = false;
      return;
    }
    setLines((curr) => [...curr, { id, who: "maya", text: "" }]);
    for (let i = 1; i <= reply.length; i += 1) {
      await wait(32);
      const slice = reply.slice(0, i);
      setLines((curr) => curr.map((line) => (line.id === id ? { ...line, text: slice } : line)));
    }
    busy.current = false;
  }

  async function ask(value: string) {
    const clean = value.trim();
    if (!clean || busy.current) return;
    busy.current = true;
    setLines((curr) => [...curr, { id: uid("you"), who: "you", text: clean }]);
    setText("");
    const person = /\btalk to (a )?(person|someone|an agent)|speak to (a )?(person|someone)|real person|human agent\b/i.test(clean);
    let reply = papMayaReply(clean, book, topic.current);
    topic.current = reply.topic;
    let spoken = reply.text;
    if (callback.current || person) {
      try {
        const turn = await postMaya({
          action: "turn",
          path: "callback",
          site: "premier-auto-plus",
          session_id: sessionId.current || undefined,
          text: clean,
          save: true,
        });
        if (turn.session_id) sessionId.current = turn.session_id;
        if (turn.path === "callback") callback.current = true;
        spoken = turn.reading?.suggested_reply || spoken;
      } catch {
        spoken = "I couldn't reach the desk just then. Leave your name, email, and phone and I'll try the handoff again.";
      }
    }
    await reveal(spoken);
  }

  async function talkToPerson() {
    if (busy.current) return;
    busy.current = true;
    setLines((curr) => [...curr, { id: uid("you"), who: "you", text: "Talk to a person" }]);
    let spoken = "I can have a person call you. What name should they ask for?";
    try {
      const turn = await postMaya({
        action: "talk_to_person",
        source: "button",
        site: "premier-auto-plus",
        session_id: sessionId.current || undefined,
        save: true,
      });
      if (turn.session_id) sessionId.current = turn.session_id;
      callback.current = true;
      spoken = turn.reading?.suggested_reply || spoken;
    } catch {
      spoken = "I couldn't reach the desk just then. Tell me your name, email, and phone here.";
    }
    await reveal(spoken);
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end">
      {open ? (
        <section className="mb-3 flex h-[26rem] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-black/10 bg-white text-[#122033] shadow-2xl">
          <header className="flex items-center gap-3 bg-[var(--pap-ink)] px-4 py-3 text-white">
            <span className="grid size-10 place-items-center rounded-full bg-[var(--pap-accent)] text-sm font-bold text-[var(--pap-on)]">M</span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-extrabold leading-none">Maya</span>
              <span className="mt-1 block text-[11px] text-white/70">Premier Auto Plus</span>
            </span>
            <button type="button" onClick={() => setOpen(false)} className="text-sm text-white/80">Close</button>
          </header>
          <div ref={scroller} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
            {lines.map((line) => (
              <p key={line.id} className={line.who === "maya" ? "max-w-[88%] rounded-2xl rounded-bl-md bg-[#F3F5F8] px-4 py-3 text-sm leading-relaxed" : "ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-[var(--pap-ink)] px-4 py-3 text-sm leading-relaxed text-white"}>
                {line.text || "…"}
              </p>
            ))}
            {typing ? (
              <p className="flex w-fit gap-1 rounded-2xl bg-[#F3F5F8] px-4 py-3" aria-label="Maya is typing">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" style={{ animation: "maya-dot 1s infinite" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" style={{ animation: "maya-dot 1s infinite 150ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" style={{ animation: "maya-dot 1s infinite 300ms" }} />
              </p>
            ) : null}
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 pt-3 pb-1">
            <button type="button" onClick={() => void talkToPerson()} className="shrink-0 rounded-full bg-[var(--pap-ink)] px-3 py-1.5 text-xs font-bold text-white">Talk to a person</button>
            {["I need a car", "Shipping to Nigeria", "I have a trade"].map((chip) => (
              <button key={chip} type="button" onClick={() => void ask(chip)} className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs">{chip}</button>
            ))}
          </div>
          <form className="flex gap-2 px-4 pt-1 pb-4" onSubmit={(event: FormEvent) => { event.preventDefault(); void ask(text); }}>
            <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Ask Maya" className="min-w-0 flex-1 rounded-full border border-slate-200 px-4 py-3 text-sm" />
            <button className="rounded-full bg-[var(--pap-accent)] px-4 py-3 text-sm font-bold text-[var(--pap-on)]">Send</button>
          </form>
        </section>
      ) : null}
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex items-center gap-2 rounded-full bg-[var(--pap-accent)] py-2 pr-4 pl-2 text-sm font-bold text-[var(--pap-on)] shadow-xl">
        <span className="grid size-10 place-items-center rounded-full bg-black/10">M</span>
        Ask Maya
      </button>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal" />
    </label>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 font-normal">
        <option value="">Select one</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function validate(step: number, draft: Draft) {
  if (step === 1) {
    if (!draft.name.trim() || !draft.phone.trim() || !draft.email.includes("@") || !/^\d{5}$/.test(draft.zip.trim())) return "Name, phone, a real email, and a 5-digit ZIP are required.";
    if (!draft.residence || !draft.employment) return "Choose residence and employment.";
  }
  if (step === 2 && Number(draft.yearFrom) > Number(draft.yearTo)) return "The start year cannot be after the end year.";
  if (step === 3 && (!draft.income || !draft.duration || !draft.credit)) return "Income, time on the job, and your own credit estimate are required. This is not a credit pull.";
  return "";
}
