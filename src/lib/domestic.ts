import { createRecord } from "@/lib/crm/data";
import { useAidyl, type Recommendation } from "@/lib/store";
import { nowIso, uid } from "@/lib/utils";

export const SITE_PAGES = [
  { id: "home", href: "/go", label: "Home" },
  { id: "solutions", href: "/go/solutions", label: "Solutions" },
  { id: "dealers", href: "/go/dealers", label: "For dealers" },
  { id: "transport", href: "/go/transport", label: "Transport" },
  { id: "export", href: "/go/export", label: "Export" },
  { id: "sourcing", href: "/go/sourcing", label: "Sourcing" },
  { id: "demo", href: "/go/demo", label: "Request a demo" },
  { id: "contact", href: "/go/contact", label: "Contact" },
] as const;

export type SitePageId = (typeof SITE_PAGES)[number]["id"];

export type DesignId = "harbor" | "night" | "paper" | "signal" | "coast" | "lot";
export type SiteBrand = "carshipy" | "pap";

export type Visit = {
  id: string;
  at: string;
  path: string;
  event: "view" | "ask" | "submit" | "fail";
  detail: string;
};

export type FocusId = "dealer" | "car" | "transport" | "export";

export type DomesticBook = {
  design: DesignId;
  phone: string;
  email: string;
  cities: string;
  headline: string;
  subhead: string;
  offer: string;
  cta: string;
  focus: FocusId;
  brand: SiteBrand;
  visits: Visit[];
};

export type Theme = {
  page: string;
  bar: string;
  hero: string;
  card: string;
  soft: string;
  band: string;
  accent: string;
  ghost: string;
  muted: string;
  ink: string;
};

export const DESIGNS: { id: DesignId; name: string; note: string; swatch: string[] }[] = [
  { id: "harbor", name: "Harbor", note: "White bar, red actions, navy heroes. The dealer page you shared.", swatch: ["#ffffff", "#0c2340", "#dc2626"] },
  { id: "night", name: "Night desk", note: "Dark field and a brass line. Quieter, for a late read.", swatch: ["#14110e", "#8c6239", "#f4efe6"] },
  { id: "paper", name: "Paper", note: "Warm paper and a serif headline.", swatch: ["#f6f1e8", "#1c1915", "#1f4d3a"] },
  { id: "signal", name: "Signal", note: "Black and white, one red action.", swatch: ["#fafafa", "#111111", "#e11d2e"] },
  { id: "coast", name: "Coast", note: "Cool gray. Transport and the port sit forward.", swatch: ["#f3f6f8", "#16324f", "#3d7a8c"] },
  { id: "lot", name: "Lot", note: "Sunset ground and big dealer type.", swatch: ["#2a2118", "#f0d3b0", "#9a3412"] },
];

const THEMES: Record<DesignId, Theme> = {
  harbor: {
    page: "bg-white text-slate-900",
    bar: "border-b border-slate-200 bg-white text-slate-900",
    hero: "bg-[#0c2340] text-white",
    card: "border border-slate-200 bg-white",
    soft: "bg-slate-50",
    band: "bg-[#0c2340] text-white",
    accent: "bg-red-600 text-white hover:bg-red-700",
    ghost: "border border-white/40 text-white hover:bg-white/10",
    muted: "text-slate-600",
    ink: "text-slate-900",
  },
  night: {
    page: "bg-[#14110e] text-[#f4efe6]",
    bar: "border-b border-white/10 bg-[#1c1814] text-[#f4efe6]",
    hero: "bg-[#1c1814] text-[#f4efe6]",
    card: "border border-white/10 bg-[#221c17]",
    soft: "bg-[#1c1814]",
    band: "bg-[#8c6239] text-[#1c1814]",
    accent: "bg-[#8c6239] text-[#1c1814] hover:bg-[#a0784c]",
    ghost: "border border-[#f4efe6]/30 text-[#f4efe6]",
    muted: "text-[#cbbba6]",
    ink: "text-[#f4efe6]",
  },
  paper: {
    page: "bg-[#f6f1e8] text-[#1c1915]",
    bar: "border-b border-[#e3d9cc] bg-[#fbf8f3] text-[#1c1915]",
    hero: "bg-[#1f4d3a] text-[#f6f1e8]",
    card: "border border-[#e3d9cc] bg-[#fbf8f3]",
    soft: "bg-[#efeae1]",
    band: "bg-[#1c1915] text-[#f6f1e8]",
    accent: "bg-[#1f4d3a] text-[#f6f1e8] hover:bg-[#173c2d]",
    ghost: "border border-[#f6f1e8]/40 text-[#f6f1e8]",
    muted: "text-[#6f675e]",
    ink: "text-[#1c1915]",
  },
  signal: {
    page: "bg-white text-neutral-950",
    bar: "border-b border-neutral-200 bg-white text-neutral-950",
    hero: "bg-neutral-950 text-white",
    card: "border border-neutral-200 bg-white",
    soft: "bg-neutral-100",
    band: "bg-neutral-950 text-white",
    accent: "bg-[#e11d2e] text-white hover:bg-[#be1826]",
    ghost: "border border-white text-white",
    muted: "text-neutral-600",
    ink: "text-neutral-950",
  },
  coast: {
    page: "bg-[#f3f6f8] text-[#16324f]",
    bar: "border-b border-[#d5e0e8] bg-white text-[#16324f]",
    hero: "bg-[#16324f] text-white",
    card: "border border-[#d5e0e8] bg-white",
    soft: "bg-white",
    band: "bg-[#3d7a8c] text-white",
    accent: "bg-[#16324f] text-white hover:bg-[#0f2439]",
    ghost: "border border-white/50 text-white",
    muted: "text-[#5c7284]",
    ink: "text-[#16324f]",
  },
  lot: {
    page: "bg-[#f7efe6] text-[#2a2118]",
    bar: "border-b border-[#e6d5c3] bg-[#fffaf5] text-[#2a2118]",
    hero: "bg-[#2a2118] text-[#f0d3b0]",
    card: "border border-[#e6d5c3] bg-white",
    soft: "bg-[#fffaf5]",
    band: "bg-[#9a3412] text-white",
    accent: "bg-[#9a3412] text-white hover:bg-[#7c2a0e]",
    ghost: "border border-[#f0d3b0] text-[#f0d3b0]",
    muted: "text-[#7a6554]",
    ink: "text-[#2a2118]",
  },
};

export function themeFor(id: DesignId) {
  return THEMES[id] ?? THEMES.harbor;
}

export const SCENES: Record<FocusId, { src: string; alt: string; label: string }> = {
  dealer: { src: "/site/dealership.jpg", alt: "A glass dealership at dusk", label: "The lot" },
  car: { src: "/site/sedan.jpg", alt: "A silver sedan waiting on the lot", label: "The car" },
  transport: { src: "/site/carrier.jpg", alt: "A truck carrying cars down the highway", label: "The road" },
  export: { src: "/site/port.jpg", alt: "Cars driving onto a ship", label: "The port" },
};

export function sceneFor(focus: FocusId) {
  return SCENES[focus] ?? SCENES.dealer;
}

export function siteVoice(book: DomesticBook) {
  if (book.brand === "pap") {
    return {
      name: "Premier Auto Plus",
      powered: "Powered by Carshipy",
      kicker: "Premier Auto Plus",
      headline: "The car you want, from a store that will go get it.",
      subhead: "Local buyers, the right car, and a way to move it across town or onto a ship.",
      offer: "Tell the store the car. A person calls you back.",
      cta: "Talk to the store",
    };
  }
  return {
    name: "Carshipy",
    powered: "Powered by Aidyl Systems",
    kicker: "Carshipy",
    headline: book.headline,
    subhead: book.subhead,
    offer: book.offer,
    cta: book.cta,
  };
}

export function emptyInternational(): DomesticBook {
  return {
    design: "harbor",
    phone: "+1 (713) 555-0148",
    email: "export@carshipy.com",
    cities: "Houston, TX · Savannah, GA · Newark, NJ",
    headline: "The car, the port, and the buyer overseas.",
    subhead: "Carshipy takes a vehicle from a U.S. seller to a buyer outside the country. Name the car and the destination. Nothing is booked from the form.",
    offer: "Tell us the car and the country. A person calls before anything ships.",
    cta: "Start an export",
    focus: "export",
    brand: "carshipy",
    visits: [],
  };
}
export function emptyDomestic(): DomesticBook {
  return {
    design: "harbor",
    phone: "+1 (334) 555-0199",
    email: "partners@carshipy.com",
    cities: "Montgomery, AL · Atlanta, GA",
    headline: "Grow your dealership locally and globally.",
    subhead: "Market the cars you have, find the ones your buyers want, and move them across the country or onto a ship.",
    offer: "Tell us the car. We'll call you about a better deal.",
    cta: "Request a demo",
    focus: "dealer",
    brand: "carshipy",
    visits: [],
  };
}

export function logVisit(path: string, event: Visit["event"], detail: string, bookKey: "domestic" | "international" = "domestic") {
  const visit: Visit = { id: uid("vis"), at: nowIso(), path, event, detail: detail.slice(0, 240) };
  if (bookKey === "international") {
    const book = useAidyl.getState().international;
    useAidyl.getState().setInternational({ ...book, visits: [visit, ...book.visits].slice(0, 200) });
    return;
  }
  const book = useAidyl.getState().domestic;
  useAidyl.getState().setDomestic({ ...book, visits: [visit, ...book.visits].slice(0, 200) });
}

export function mayaSiteReply(text: string) {
  const lower = text.toLowerCase().trim();
  if (/^(yoo+|yo+|hey+|hi+|hello+|sup|thanks|thank you)\b/.test(lower) || lower.length < 6) {
    return "Hey. Are you looking for a car, or do you need one moved?";
  }
  if (/transport|pickup|deliver|truck|haul/.test(lower)) {
    return "We move cars inside the country. The transport page asks for the pickup and where it should land. I can walk you there.";
  }
  if (/export|ship|overseas|port|nigeria|ghana|container/.test(lower)) {
    return "If the buyer is outside the U.S., start with the car and the country. I'll send you to that page. A person confirms the rest.";
  }
  if (/demo|dealership|my store|my lot|partner/.test(lower)) {
    return "If you run a store, the demo is a look at how buyers find you. What city is the lot in?";
  }
  if (/financ|credit|down payment|westlake|loan|monthly/.test(lower)) {
    return "I can take what you hope to put down. I can't approve a loan from here. A specialist calls you back.";
  }
  if (/camry|better deal|find|sedan|suv|car|budget/.test(lower)) {
    return "Tell me the car and the city, then use Find a better deal. Someone follows up. Nothing is reserved until they call.";
  }
  return "I can help you find a car, move one, or set a demo for your store. Which of those is it?";
}

export function experienceReport(book: DomesticBook) {
  const views = book.visits.filter((visit) => visit.event === "view");
  const asks = book.visits.filter((visit) => visit.event === "ask");
  const submits = book.visits.filter((visit) => visit.event === "submit");
  const fails = book.visits.filter((visit) => visit.event === "fail");
  const byPath = new Map<string, number>();
  for (const visit of views) byPath.set(visit.path, (byPath.get(visit.path) ?? 0) + 1);
  const top = [...byPath.entries()].sort((a, b) => b[1] - a[1])[0];
  const lines = [
    `${views.length} page views, ${asks.length} questions to Maya, ${submits.length} submitted, ${fails.length} failed.`,
    top ? `Most opened page: ${top[0]} (${top[1]}).` : "Nobody has opened the public site in this browser yet.",
    submits.length
      ? "A submit is a Carshipy lead. It is not a lender decision and not a sourced car."
      : "No request has been submitted yet, so there is nothing to call.",
  ];
  return {
    title: "Public site, visitor experience",
    summary: lines.join(" "),
    rows: book.visits.slice(0, 12).map((visit) => [visit.at.slice(0, 16).replace("T", " "), visit.event, visit.path, visit.detail]),
  };
}

const INTAKE: Record<string, { vehicle: string; stage: string; urgent: boolean; action: string }> = {
  sourcing: {
    vehicle: "",
    stage: "Discovery",
    urgent: true,
    action: "Call them and confirm the vehicle and the city before anyone talks financing. Do not promise a car or a lender.",
  },
  demo: {
    vehicle: "Platform demo",
    stage: "Discovery",
    urgent: false,
    action: "Book the demo only after you know what the store sells.",
  },
  transport: {
    vehicle: "",
    stage: "Discovery",
    urgent: false,
    action: "Confirm pickup city and the vehicle. Do not quote freight you have not priced.",
  },
  export: {
    vehicle: "",
    stage: "Discovery",
    urgent: false,
    action: "Confirm destination and vehicle. This is not a booking.",
  },
  dealers: {
    vehicle: "Dealer partnership",
    stage: "Discovery",
    urgent: false,
    action: "Call the store. Do not mark them enrolled.",
  },
  contact: {
    vehicle: "General contact",
    stage: "Discovery",
    urgent: false,
    action: "Read the message and reply. Don't file it as a buyer unless they named a car.",
  },
};

export async function submitIntake(input: {
  kind: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  vehicle: string;
  budget: string;
  downPayment: string;
  note: string;
  company?: string;
  bookKey?: "domestic" | "international";
}) {
  const spec = INTAKE[input.kind] ?? INTAKE.contact;
  const name = input.name.trim();
  const email = input.email.trim();
  const phone = input.phone.trim();
  const location = input.location.trim();
  const vehicle = (input.vehicle.trim() || spec.vehicle).trim();
  if (!name || !email || !phone || !location || !vehicle) {
    throw new Error("Name, email, phone, city, and what they want are required.");
  }
  const item = await createRecord({
    slug: "carshipy",
    table: "tbl_leads",
    agent: "maya",
    values: {
      name,
      email,
      phone,
      location,
      preferredVehicle: vehicle,
      budget: input.budget.trim(),
      downPayment: input.downPayment.trim(),
      stage: spec.stage,
      statuses: "new lead, domestic poc",
      timeline: input.note.trim() ? `${input.kind} — ${input.note.trim()}` : input.kind,
      ...(input.company ? { company: input.company } : {}),
    },
  });
  const leadId = String(item.lead_id ?? "");
  logVisit(`/${input.bookKey === "international" ? "world" : "go"}/${input.kind === "home" ? "" : input.kind}`, "submit", `${name} · ${input.kind} · ${leadId}`, input.bookKey ?? "domestic");
  const title = input.kind === "sourcing" ? `${name} asked to find a better deal` : `${name} sent a ${input.kind} request`;
  useAidyl.getState().pushNotice({
    title,
    body: spec.action,
    href: "/crm/carshipy/leads",
    kind: spec.urgent ? "urgent" : "recommend",
  });
  const rec: Recommendation = {
    id: uid("rec"),
    at: nowIso(),
    module: "carshipy",
    kind: "domestic_lead",
    priority: spec.urgent ? "urgent" : "recommend",
    title,
    summary: `${name} in ${location} wants ${vehicle}. Phone ${phone}.`,
    evidence: [email, input.note.trim() || "No extra note."],
    suggestion: spec.action,
    actions: [{ id: "acknowledge", label: "I'll take it", detail: "The lead is already on the Carshipy book." }],
    href: "/crm/carshipy/leads",
    recordId: leadId,
    status: "open",
    fingerprint: `domestic-${leadId}`,
    analyst: "maya",
  };
  useAidyl.getState().addRecommendation(rec);
  const report = experienceReport(input.bookKey === "international" ? useAidyl.getState().international : useAidyl.getState().domestic);
  useAidyl.getState().archiveReport({
    module: "carshipy",
    title: report.title,
    subtitle: "Maya, after a public-site request",
    preparedBy: "Maya",
    agent: "Maya",
    notes: report.summary,
    sections: [{ heading: "Recent visits", columns: ["When", "Event", "Page", "Detail"], rows: report.rows }],
  });
  return leadId;
}

export function domesticDeskReply(text: string) {
  if (!/domestic poc|public site|visitor|landing page|find me a better deal/i.test(text)) return null;
  const report = experienceReport(useAidyl.getState().domestic);
  const design = DESIGNS.find((item) => item.id === useAidyl.getState().domestic.design)?.name ?? "Harbor";
  return `The public site is on ${design}. ${report.summary} Open Domestic POC if you want the pages, or Carshipy leads if someone already submitted.`;
}
