import { nowIso, uid } from "./utils.ts";

export const FINANCE_STAGES = [
  { id: "acquisition", label: "1. Customer acquisition", short: "Acquisition" },
  { id: "prequal", label: "2. Pre-qualification", short: "Pre-qual" },
  { id: "sourcing", label: "3. Sourcing", short: "Sourcing" },
  { id: "execution", label: "4. Transaction execution", short: "Execution" },
  { id: "logged", label: "5. Logged", short: "Logged" },
] as const;

export type FinanceStage = (typeof FINANCE_STAGES)[number]["id"];

export const LENDER_STATES = [
  { id: "none", label: "No decision yet" },
  { id: "pending", label: "Pending" },
  { id: "more_information", label: "More information" },
  { id: "prequalified", label: "Prequalified" },
  { id: "conditional", label: "Conditional" },
  { id: "approved", label: "Approved" },
  { id: "declined", label: "Declined" },
  { id: "expired", label: "Expired" },
  { id: "funded", label: "Funded" },
] as const;

export type LenderState = (typeof LENDER_STATES)[number]["id"];

export type LenderProfile = {
  id: string;
  name: string;
  phase1: boolean;
  buyBox: string;
  funding: string;
  stipulations: string;
  economics: string;
  updatedAt: string;
};

export type AuctionHouse = {
  id: string;
  name: string;
  region: string;
  notes: string;
};

export type FinanceAd = {
  id: string;
  code: string;
  vehicle: string;
  downPayment: string;
  spend: string;
  status: "draft" | "approved" | "paused";
  createdAt: string;
};

export type FinanceEvent = {
  at: string;
  stage: FinanceStage;
  action: string;
  by: string;
  detail: string;
};

export type FinanceFile = {
  id: string;
  customer: string;
  phone: string;
  email: string;
  vehicleWanted: string;
  budget: string;
  downPayment: string;
  adId: string;
  lenderId: string;
  lenderState: LenderState;
  lenderNote: string;
  auctionId: string;
  vehicleChosen: string;
  eligibility: "unconfirmed" | "confirmed" | "refused";
  stage: FinanceStage;
  events: FinanceEvent[];
  createdAt: string;
};

export type FinanceBook = {
  lenders: LenderProfile[];
  auctions: AuctionHouse[];
  ads: FinanceAd[];
  files: FinanceFile[];
};

const LENDER_NAMES: { name: string; phase1?: boolean }[] = [
  { name: "Westlake", phase1: true },
  { name: "Credit Acceptance", phase1: true },
  { name: "Exeter Finance" },
  { name: "Santander Consumer USA" },
  { name: "Ally Financial" },
  { name: "Capital One Auto Finance" },
  { name: "Global Lending Services" },
  { name: "American Credit Acceptance" },
  { name: "Consumer Portfolio Services" },
  { name: "Flagship Credit Acceptance" },
  { name: "United Auto Credit Corporation" },
  { name: "TD Auto Finance" },
  { name: "Chase Auto" },
];

const AUCTIONS: { name: string; region: string }[] = [
  { name: "OPENLANE", region: "North America" },
  { name: "Manheim", region: "United States" },
  { name: "ADESA", region: "North America" },
  { name: "ACV Auctions", region: "United States" },
  { name: "Copart", region: "United States" },
  { name: "IAA", region: "United States" },
  { name: "America's Auto Auction", region: "United States" },
  { name: "Ally SmartAuction", region: "United States" },
  { name: "EBlock", region: "Canada" },
  { name: "CarMax Auctions", region: "United States" },
  { name: "Aucnet", region: "Japan" },
  { name: "BCA", region: "Europe" },
  { name: "Autorola", region: "Europe" },
  { name: "Ritchie Bros.", region: "International" },
];

export function emptyFinanceBook(): FinanceBook {
  return {
    lenders: LENDER_NAMES.map((item) => ({
      id: item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name: item.name,
      phase1: Boolean(item.phase1),
      buyBox: "",
      funding: "",
      stipulations: "",
      economics: "",
      updatedAt: "",
    })),
    auctions: AUCTIONS.map((item) => ({
      id: item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name: item.name,
      region: item.region,
      notes: "",
    })),
    ads: [
      {
        id: "ad-camry-2019",
        code: "camry-2500",
        vehicle: "2019 Toyota Camry",
        downPayment: "2500",
        spend: "",
        status: "draft",
        createdAt: "2026-12-02T00:00:00.000Z",
      },
    ],
    files: [],
  };
}

export function financeEvent(stage: FinanceStage, action: string, by: string, detail: string): FinanceEvent {
  return { at: nowIso(), stage, action, by, detail };
}

export function slugCode(vehicle: string, taken: string[]) {
  const base = vehicle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 42) || "vehicle";
  let code = base;
  let n = 2;
  while (taken.includes(code)) {
    code = `${base}-${n}`;
    n += 1;
  }
  return code;
}

const STOP = new Set(["the", "and", "for", "with", "from", "that", "this", "into", "your", "a"]);

function words(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
}

export type PrepLine = { tone: "match" | "blank" | "block"; text: string };

export function financePrep(file: FinanceFile, book: FinanceBook): { lines: PrepLine[]; lenderId: string; auctionId: string } {
  const wanted = words(`${file.vehicleWanted} ${file.budget} ${file.downPayment}`);
  const lines: PrepLine[] = [];
  let lenderId = "";
  let best = 0;

  if (file.lenderState === "declined" || file.lenderState === "expired") {
    lines.push({ tone: "block", text: "Sourcing stays closed. The recorded lender state is declined or expired." });
    return { lines, lenderId: "", auctionId: "" };
  }

  for (const lender of book.lenders) {
    const box = words(lender.buyBox);
    if (!box.length) continue;
    const hit = box.filter((word) => wanted.includes(word)).length;
    if (hit > best) {
      best = hit;
      lenderId = lender.id;
    }
  }

  if (!best) {
    lines.push({
      tone: "blank",
      text: "No buy box overlaps this customer's vehicle or budget. Finance Prep will not invent a match. Write the buy box on a lender card first.",
    });
  } else {
    const lender = book.lenders.find((item) => item.id === lenderId);
    lines.push({
      tone: "match",
      text: `${lender?.name ?? "A lender"} buy box shares ${best} word${best === 1 ? "" : "s"} with what the customer asked for. That is a sourcing hint, not a credit decision.`,
    });
  }

  let auctionId = "";
  let auctionBest = 0;
  for (const house of book.auctions) {
    const note = words(house.notes);
    if (!note.length) continue;
    const hit = note.filter((word) => wanted.includes(word)).length;
    if (hit > auctionBest) {
      auctionBest = hit;
      auctionId = house.id;
    }
  }
  if (!auctionBest) {
    lines.push({
      tone: "blank",
      text: "Auction notes are empty for this vehicle, so no house is recommended. None of these platforms are connected.",
    });
  } else {
    const house = book.auctions.find((item) => item.id === auctionId);
    lines.push({
      tone: "match",
      text: `${house?.name ?? "An auction"} notes mention this vehicle. Still confirm it with the lender before anyone buys it.`,
    });
  }
  return { lines, lenderId, auctionId };
}

export function newFile(input: {
  customer: string;
  phone: string;
  email: string;
  vehicleWanted: string;
  budget: string;
  downPayment: string;
  adId: string;
  by: string;
}): FinanceFile {
  const createdAt = nowIso();
  return {
    id: uid("tx"),
    customer: input.customer.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    vehicleWanted: input.vehicleWanted.trim(),
    budget: input.budget.trim(),
    downPayment: input.downPayment.trim(),
    adId: input.adId,
    lenderId: "",
    lenderState: "none",
    lenderNote: "",
    auctionId: "",
    vehicleChosen: "",
    eligibility: "unconfirmed",
    stage: "prequal",
    createdAt,
    events: [
      financeEvent("acquisition", "Landing opened", input.by, "Customer came in from a vehicle link."),
      financeEvent("prequal", "Pre-qualification noted", input.by, "No credit pull. Nothing was sent to a lender."),
    ],
  };
}

export function fundedCount(files: FinanceFile[]) {
  return files.filter((file) => file.lenderState === "funded").length;
}

export function adStats(ad: FinanceAd, files: FinanceFile[]) {
  const mine = files.filter((file) => file.adId === ad.id);
  const funded = mine.filter((file) => file.lenderState === "funded").length;
  const spend = Number(ad.spend);
  const cost = Number.isFinite(spend) && spend > 0 && mine.length ? spend / mine.length : null;
  return { submits: mine.length, funded, cost };
}
