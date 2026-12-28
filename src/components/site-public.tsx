import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { logVisit, mayaSiteReply, sceneFor, siteVoice, submitIntake, themeFor, type SitePageId } from "@/lib/domestic";
import { postMaya } from "@/lib/maya-callback";
import { SITE_PAGES } from "@/lib/domestic";
import { useSiteBook, useSiteScope } from "@/lib/site-scope";
import { uid } from "@/lib/utils";

const LINKS = [
  { page: "solutions", label: "Solutions" },
  { page: "dealers", label: "For dealers" },
  { page: "transport", label: "Transport" },
  { page: "export", label: "Export" },
  { page: "contact", label: "Contact us" },
] as const;

const STORIES = [
  { page: "solutions", title: "For your store", copy: "Show the cars, take the questions, and get a call booked.", image: "/site/showroom.jpg", alt: "A conversation beside a sedan in a showroom" },
  { page: "sourcing", title: "Find a better deal", copy: "Name the car you actually want. We call you back.", image: "/site/sedan.jpg", alt: "A silver sedan on a dealership lot" },
  { page: "transport", title: "Move it", copy: "Pickup at the lot or the auction. Delivery where the buyer is.", image: "/site/carrier.jpg", alt: "A truck carrying cars on a highway" },
  { page: "export", title: "Send it farther", copy: "When the buyer is overseas, the trip starts at the port.", image: "/site/port.jpg", alt: "Cars driving onto a ship" },
] as const;

const INTAKES: Record<string, { kicker: string; title: string; lede: string; image: string; alt: string; steps: string[]; vehicleLabel: string; placeLabel: string; money?: boolean; dealer?: boolean }> = {
  demo: {
    kicker: "A walkthrough",
    title: "See how buyers find your store.",
    lede: "Fifteen minutes on your cars, your city, and the way a shopper asks for a call. No paperwork in this form.",
    image: "/site/showroom.jpg",
    alt: "A specialist and a customer beside a sedan",
    steps: ["Tell us the store and the city.", "We walk the path a buyer takes.", "You choose whether you want a follow-up."],
    vehicleLabel: "Dealership name",
    placeLabel: "City",
    dealer: true,
  },
  transport: {
    kicker: "Inside the country",
    title: "From the lot to their driveway.",
    lede: "Auction, store, or a private seller. Tell us where the car is and where it needs to be.",
    image: "/site/carrier.jpg",
    alt: "Cars loaded on a highway carrier",
    steps: ["Share the pickup and the drop-off.", "Name the vehicle.", "A coordinator calls with the next step."],
    vehicleLabel: "Vehicle",
    placeLabel: "Pickup city",
  },
  export: {
    kicker: "Beyond the U.S.",
    title: "Your next buyer may be overseas.",
    lede: "Start with the car and the country. We follow up about the port, the paperwork, and the timing.",
    image: "/site/port.jpg",
    alt: "Cars boarding a vehicle ship",
    steps: ["Name the vehicle.", "Name the destination.", "We call before anything is booked."],
    vehicleLabel: "Vehicle",
    placeLabel: "Destination",
  },
  dealers: {
    kicker: "Dealers",
    title: "Put your inventory in front of more buyers.",
    lede: "Independent stores use Carshipy to be found locally and by buyers who are not in the same country.",
    image: "/site/dealership.jpg",
    alt: "A modern dealership at dusk",
    steps: ["Send the store name.", "Tell us the city.", "We call to see if it is a fit."],
    vehicleLabel: "Dealership name",
    placeLabel: "City",
    dealer: true,
  },
  sourcing: {
    kicker: "Find a car",
    title: "Tell us the car you actually want.",
    lede: "Saw something in an ad and want a better fit? Leave the vehicle, the city, and a way to reach you.",
    image: "/site/sedan.jpg",
    alt: "A silver sedan in daylight",
    steps: ["Describe the car.", "Share a budget if you have one.", "A specialist calls. Nothing is reserved yet."],
    vehicleLabel: "Vehicle you want",
    placeLabel: "Your city",
    money: true,
  },
  contact: {
    kicker: "Talk to us",
    title: "Ask about a car, a move, or your store.",
    lede: "Leave a note. A person answers. If you already know the page, Maya can point you there first.",
    image: "/site/showroom.jpg",
    alt: "Inside a bright showroom",
    steps: ["Say what you need.", "Leave a phone number.", "We reply from Carshipy."],
    vehicleLabel: "What is this about?",
    placeLabel: "City",
  },
};

export function SiteFrame({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const scope = useSiteScope();
  const book = useSiteBook();
  const voice = siteVoice(book);
  const theme = themeFor(book.brand === "pap" ? "harbor" : book.design);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    logVisit(path, "view", "Opened", scope.bookKey);
  }, [path]);

  return (
    <div className={`min-h-screen ${theme.page}`}>
      <header className={`sticky top-0 z-30 ${theme.bar}`}>
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 md:px-6">
          <Link to={scope.home} className="leading-none">
            <span className={`block font-display text-2xl ${theme.ink}`}>{voice.name}</span>
            <span className={`block text-[10px] tracking-wide ${theme.muted}`}>{voice.powered}</span>
          </Link>
          <nav className="ml-auto hidden items-center gap-5 text-sm md:flex">
            {LINKS.map((item) => (
              <Link key={item.page} to={scope.page} params={{ page: item.page }} className={path === `${scope.home}/${item.page}` ? "font-medium" : theme.muted}>
                {item.label}
              </Link>
            ))}
            <Link to={scope.page} params={{ page: "demo" }} className={`rounded-full px-4 py-2 text-sm ${theme.accent}`}>{voice.cta}</Link>
          </nav>
          <button type="button" className={`ml-auto rounded-full border px-4 py-2 text-sm md:hidden ${theme.ink}`} onClick={() => setOpen((v) => !v)}>
            {open ? "Close" : "Menu"}
          </button>
        </div>
        {open ? (
          <div className="flex flex-col gap-1 px-4 pb-4 md:hidden">
            {LINKS.map((item) => (
              <Link key={item.page} to={scope.page} params={{ page: item.page }} onClick={() => setOpen(false)} className="px-1 py-2 text-sm">{item.label}</Link>
            ))}
            <Link to={scope.page} params={{ page: "sourcing" }} onClick={() => setOpen(false)} className="px-1 py-2 text-sm">Find a better deal</Link>
            <Link to={scope.page} params={{ page: "demo" }} onClick={() => setOpen(false)} className={`mt-2 rounded-full px-4 py-3 text-center text-sm ${theme.accent}`}>{voice.cta}</Link>
          </div>
        ) : null}
      </header>
      {children}
      <footer className={`${theme.band}`}>
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.4fr_1fr] md:px-6">
          <div>
            <p className="font-display text-3xl">The next car, the next buyer, the next mile.</p>
            <p className="mt-3 max-w-md text-sm opacity-80">{book.cities}</p>
          </div>
          <div className="text-sm">
            <p>{book.phone}</p>
            <p className="mt-1 opacity-80">{book.email}</p>
            <Link to={scope.page} params={{ page: "contact" }} className={`mt-4 inline-block rounded-full px-4 py-2 ${theme.accent}`}>Contact us</Link>
          </div>
        </div>
      </footer>
      <SiteMaya />
    </div>
  );
}

export function SitePage({ page }: { page: string }) {
  if (page === "home") return <Home />;
  if (page === "solutions") return <Solutions />;
  const intake = INTAKES[page];
  if (intake) return <Intake kind={page} {...intake} />;
  return <Missing />;
}

function Missing() {
  const scope = useSiteScope();
  return (
    <main className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-display text-4xl">That page is not on this site.</h1>
      <Link to={scope.home} className="mt-4 inline-block text-sm underline">Back home</Link>
    </main>
  );
}

function Home() {
  const scope = useSiteScope();
  const book = useSiteBook();
  const voice = siteVoice(book);
  const theme = themeFor(book.brand === "pap" ? "harbor" : book.design);
  const scene = sceneFor(book.brand === "pap" ? "dealer" : book.focus);
  return (
    <main>
      <section className="relative min-h-[34rem] overflow-hidden text-white">
        <img src={scene.src} alt={scene.alt} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/15" />
        <div className="relative mx-auto flex min-h-[34rem] max-w-6xl items-end px-4 py-14 md:items-center md:px-6">
          <div className="max-w-xl pb-4">
            <p className="text-xs tracking-[0.22em] uppercase text-white/70">{voice.kicker}</p>
            <h1 className="mt-3 font-display text-4xl leading-[0.95] md:text-6xl">{voice.headline}</h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-white/85">{voice.subhead}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={scope.page} params={{ page: "demo" }} className={`rounded-full px-5 py-3 text-sm ${theme.accent}`}>{voice.cta}</Link>
              <Link to={scope.page} params={{ page: "sourcing" }} className="rounded-full border border-white/50 px-5 py-3 text-sm text-white">Find a better deal</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-2 md:px-6">
        <img src="/site/sedan.jpg" alt="A silver sedan on a lot" className="h-80 w-full rounded-3xl object-cover" />
        <div>
          <p className={`text-xs tracking-[0.18em] uppercase ${theme.muted}`}>Start with the car</p>
          <h2 className="mt-2 font-display text-4xl leading-none md:text-5xl">{voice.offer}</h2>
          <ol className="mt-6 space-y-4">
            {["You see a car worth a second look.", "You tell us what you want and where you are.", "A specialist calls. The car is not held until then."].map((step, index) => (
              <li key={step} className="flex gap-3 text-sm">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ${theme.accent}`}>{index + 1}</span>
                <span className="pt-1">{step}</span>
              </li>
            ))}
          </ol>
          <Link to={scope.page} params={{ page: "sourcing" }} className={`mt-6 inline-block rounded-full px-5 py-3 text-sm ${theme.accent}`}>Find a better deal</Link>
        </div>
      </section>

      <section className={`px-4 py-14 md:px-6 ${theme.soft}`}>
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-4xl">Four ways in.</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {STORIES.map((story) => (
              <Link key={story.page} to={scope.page} params={{ page: story.page }} className="group overflow-hidden rounded-3xl">
                <span className="relative block h-56">
                  <img src={story.image} alt={story.alt} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/75 to-black/10" />
                  <span className="absolute right-0 bottom-0 left-0 p-5 text-white">
                    <span className="block font-display text-3xl">{story.title}</span>
                    <span className="mt-1 block text-sm text-white/85">{story.copy}</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function Solutions() {
  const scope = useSiteScope();
  const theme = themeFor(useSiteBook().design);
  const items = [
    ["Your buyers", "Shoppers ask about a car. You get the conversation, not a pile of missed calls.", "/site/showroom.jpg"],
    ["The car they want", "If the ad is not the right car, they can say what is.", "/site/sedan.jpg"],
    ["The road", "Pickup and delivery inside the country, arranged with a person.", "/site/carrier.jpg"],
    ["The water", "When the sale leaves the U.S., the port is part of the story.", "/site/port.jpg"],
  ];
  return (
    <main>
      <section className="relative min-h-[22rem] overflow-hidden text-white">
        <img src="/site/showroom.jpg" alt="Inside a showroom" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/50" />
        <div className="relative mx-auto flex min-h-[22rem] max-w-6xl items-end px-4 py-12 md:px-6">
          <div className="max-w-xl">
            <p className="text-xs tracking-[0.18em] uppercase text-white/70">Solutions</p>
            <h1 className="mt-2 font-display text-4xl md:text-6xl">One place for the sale, the move, and the buyer.</h1>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 md:grid-cols-2 md:px-6">
        {items.map(([title, copy, image]) => (
          <article key={title} className={`overflow-hidden rounded-3xl ${theme.card}`}>
            <img src={image} alt="" className="h-48 w-full object-cover" />
            <div className="p-5">
              <h2 className="font-display text-3xl">{title}</h2>
              <p className={`mt-2 text-sm leading-relaxed ${theme.muted}`}>{copy}</p>
            </div>
          </article>
        ))}
      </section>
      <div className="mx-auto max-w-6xl px-4 pb-4 md:px-6">
        <Link to={scope.page} params={{ page: "demo" }} className={`inline-block rounded-full px-5 py-3 text-sm ${theme.accent}`}>Request a demo</Link>
      </div>
    </main>
  );
}

function Intake(props: { kind: string } & (typeof INTAKES)[string]) {
  const scope = useSiteScope();
  const book = useSiteBook();
  const theme = themeFor(book.design);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [budget, setBudget] = useState("");
  const [down, setDown] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<"form" | "sending" | "done">("form");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPhase("sending");
    const started = Date.now();
    try {
      await submitIntake({ kind: props.kind, name, email, phone, location, vehicle, budget, downPayment: down, note, company: scope.company || undefined, bookKey: scope.bookKey });
      const wait = Math.max(0, 1200 - (Date.now() - started));
      window.setTimeout(() => {
        setPhase("done");
        window.setTimeout(() => {
          window.location.href = "https://carshipy.com";
        }, 2600);
      }, wait);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      setError(raw.includes("required") ? "Add your name, a way to reach you, your city, and what you need." : "That didn't send. Try again in a moment.");
      logVisit(`${scope.home}/${props.kind}`, "fail", raw || "send failed", scope.bookKey);
      setPhase("form");
    }
  }

  return (
    <main className="pb-28">
      <section className="relative h-72 overflow-hidden text-white md:h-80">
        <img src={props.image} alt={props.alt} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20" />
        <div className="relative mx-auto flex h-full max-w-6xl items-end px-4 py-8 md:px-6">
          <div>
            <p className="text-xs tracking-[0.18em] uppercase text-white/75">{props.kicker}</p>
            <h1 className="mt-2 max-w-2xl font-display text-4xl leading-none md:text-6xl">{props.title}</h1>
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[1.05fr_0.95fr] md:px-6">
        <div>
          <p className={`max-w-md text-base leading-relaxed ${theme.muted}`}>{props.lede}</p>
          <ol className="mt-8 space-y-4">
            {props.steps.map((step, index) => (
              <li key={step} className={`flex gap-4 rounded-2xl p-4 ${theme.card}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${theme.accent}`}>{index + 1}</span>
                <span className="pt-1 text-sm">{step}</span>
              </li>
            ))}
          </ol>
        </div>
        <form onSubmit={onSubmit} className={`h-fit rounded-3xl p-6 shadow-xl md:p-7 ${theme.card}`}>
          <h2 className="font-display text-3xl">Send it over</h2>
          <p className={`mt-1 text-sm ${theme.muted}`}>A person from Carshipy follows up.</p>
          <Field label="Full name" value={name} set={setName} />
          <Field label={props.vehicleLabel} value={vehicle} set={setVehicle} />
          <Field label="Email" value={email} set={setEmail} type="email" />
          <Field label="Phone" value={phone} set={setPhone} />
          <Field label={props.placeLabel} value={location} set={setLocation} />
          {props.money ? (
            <>
              <Field label="Budget" value={budget} set={setBudget} />
              <Field label="What you can put down" value={down} set={setDown} />
            </>
          ) : null}
          <label className="mt-4 block text-sm">Anything else
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} className="mt-2 w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-slate-900" />
          </label>
          {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
          <button disabled={phase !== "form"} className={`mt-5 w-full rounded-full px-4 py-3 text-sm disabled:opacity-60 ${theme.accent}`}>
            Send my request
          </button>
          <p className={`mt-4 text-xs ${theme.muted}`}>{book.phone} · {book.email}</p>
        </form>
      </div>
      {phase === "sending" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white px-8 py-10 text-center text-slate-900 shadow-2xl">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-slate-900" />
            <p className="mt-6 font-display text-3xl">Sending this now</p>
            <p className="mt-2 text-sm text-slate-600">Stay on the page. It only takes a moment.</p>
          </div>
        </div>
      ) : null}
      {phase === "done" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4">
          <div className="w-full max-w-md rounded-3xl bg-white px-8 py-10 text-center text-slate-900 shadow-2xl">
            <p className="text-xs tracking-[0.18em] uppercase text-slate-500">Carshipy</p>
            <h2 className="mt-3 font-display text-4xl">We have it.</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">Thanks{name ? `, ${name.split(" ")[0]}` : ""}. A specialist will use the number you left. Taking you to Carshipy now.</p>
            <a href="https://carshipy.com" className={`mt-6 inline-block rounded-full px-5 py-3 text-sm ${theme.accent}`}>Continue to Carshipy</a>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function Field({ label, value, set, type = "text" }: { label: string; value: string; set: (value: string) => void; type?: string }) {
  return (
    <label className="mt-4 block text-sm">{label}
      <input type={type} value={value} onChange={(e) => set(e.target.value)} className="mt-2 w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-slate-900" />
    </label>
  );
}

type ChatLine = { id: string; who: "maya" | "you"; text: string };

function SiteMaya() {
  const scope = useSiteScope();
  const theme = themeFor(useSiteBook().design);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [lines, setLines] = useState<ChatLine[]>([
    { id: "hello", who: "maya", text: "Hey. I'm Maya. Looking for a car, or moving one?" },
  ]);
  const scroller = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const sessionId = useRef("");
  const callback = useRef(false);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [lines, typing, open]);

  async function reveal(reply: string) {
    if (scope.company) reply = reply.replaceAll("Premier Auto Plus", scope.company);
    setTyping(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await wait(reduced ? 200 : 900 + Math.min(reply.length * 18, 700));
    setTyping(false);
    const id = uid("maya");
    if (reduced) {
      setLines((curr) => [...curr, { id, who: "maya", text: reply }]);
      busy.current = false;
      return;
    }
    setLines((curr) => [...curr, { id, who: "maya", text: "" }]);
    for (let i = 1; i <= reply.length; i += 1) {
      await wait(16);
      const slice = reply.slice(0, i);
      setLines((curr) => curr.map((line) => (line.id === id ? { ...line, text: slice } : line)));
    }
    busy.current = false;
  }

  async function ask(value: string) {
    const clean = value.trim();
    if (!clean || busy.current) return;
    busy.current = true;
    logVisit(window.location.pathname, "ask", clean, scope.bookKey);
    setLines((curr) => [...curr, { id: uid("you"), who: "you", text: clean }]);
    setText("");
    const person = /\btalk to (a )?(person|someone|an agent)|speak to (a )?(person|someone)|real person|human agent\b/i.test(clean);
    let reply = mayaSiteReply(clean);
    if (callback.current || person) {
      try {
        const turn = await postMaya({
          action: "turn",
          path: "callback",
          site: scope.siteId,
          session_id: sessionId.current || undefined,
          text: clean,
          save: true,
        });
        if (turn.session_id) sessionId.current = turn.session_id;
        if (turn.path === "callback") callback.current = true;
        reply = turn.reading?.suggested_reply || reply;
      } catch {
        reply = "I couldn't reach the desk just then. Leave your name, email, and phone and I'll try the handoff again.";
      }
    }
    await reveal(reply);
  }

  async function talkToPerson() {
    if (busy.current) return;
    busy.current = true;
    logVisit(window.location.pathname, "ask", "Talk to a person", scope.bookKey);
    setLines((curr) => [...curr, { id: uid("you"), who: "you", text: "Talk to a person" }]);
    let reply = "I can have a person call you. What name should they ask for?";
    try {
      const turn = await postMaya({
        action: "talk_to_person",
        source: "button",
        site: scope.siteId,
        session_id: sessionId.current || undefined,
        save: true,
      });
      if (turn.session_id) sessionId.current = turn.session_id;
      callback.current = true;
      reply = turn.reading?.suggested_reply || reply;
    } catch {
      reply = "I couldn't reach the desk just then. Tell me your name, email, and phone here.";
    }
    await reveal(reply);
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end">
      {open ? (
        <section className="mb-3 flex h-[28rem] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-black/10 bg-white text-slate-900 shadow-2xl">
          <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <span className={`flex h-11 w-11 items-center justify-center rounded-full text-sm ${theme.accent}`}>M</span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-2xl leading-none">Maya</span>
              <span className="mt-1 block text-xs text-slate-500">{scope.guide} · usually replies in a moment</span>
            </span>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 py-2 text-sm text-slate-500">Close</button>
          </header>
          <div ref={scroller} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
            {lines.map((line) => (
              <p key={line.id} className={line.who === "maya" ? "max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm leading-relaxed" : `ml-auto max-w-[85%] rounded-2xl rounded-br-md px-4 py-3 text-sm leading-relaxed ${theme.accent}`}>
                {line.text || "…"}
              </p>
            ))}
            {typing ? (
              <p className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" style={{ animation: "maya-dot 1s infinite" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" style={{ animation: "maya-dot 1s infinite 150ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" style={{ animation: "maya-dot 1s infinite 300ms" }} />
              </p>
            ) : null}
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 pt-3 pb-1">
            <button type="button" onClick={() => void talkToPerson()} className={`shrink-0 rounded-full px-3 py-2 text-xs ${theme.accent}`}>Talk to a person</button>
            {["Find a car", "Move a car", "I have a store"].map((chip) => (
              <button key={chip} type="button" onClick={() => void ask(chip)} className="shrink-0 rounded-full border border-slate-200 px-3 py-2 text-xs text-slate-600">{chip}</button>
            ))}
          </div>
          <form className="flex gap-2 px-4 pt-2 pb-4" onSubmit={(event) => { event.preventDefault(); void ask(text); }}>
            <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Ask Maya" className="min-w-0 flex-1 rounded-full border border-slate-200 px-4 py-3 text-sm" />
            <button className={`rounded-full px-4 py-3 text-sm ${theme.accent}`}>Send</button>
          </form>
        </section>
      ) : null}
      <button type="button" onClick={() => setOpen((value) => !value)} className={`flex items-center gap-3 rounded-full py-2 pr-5 pl-2 text-sm shadow-xl ${theme.accent}`}>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">M</span>
        Ask Maya
      </button>
    </div>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export const PUBLIC_PAGES: SitePageId[] = SITE_PAGES.map((page) => page.id);
