export type UpgradeTag = "Open" | "Off" | "Deferred" | "Unknown";

export type UpgradeSpace = {
  id: string;
  title: string;
  tag: UpgradeTag;
  holds: string;
  leftOpen: string;
};

export type CrmUpgrade = {
  slug: string;
  title: string;
  boundary: string;
  spaces: UpgradeSpace[];
  prompt: string[];
};

const carshipy: CrmUpgrade = {
  slug: "carshipy",
  title: "Carshipy upgrade space",
  boundary:
    "PAP is the first dealer tenant of this book, not a separate live CRM. Nothing below is a lender approval, a stored vehicle, or a published ad.",
  spaces: [
    {
      id: "tenant",
      title: "Dealer tenant",
      tag: "Open",
      holds: "PAP branding, permissions, consent, and partner configuration.",
      leftOpen: "No dealer id, no role check, and the gateway is not tenant-scoped.",
    },
    {
      id: "vehicle",
      title: "Vehicle register",
      tag: "Open",
      holds: "Immutable dealer vehicle id, VIN, listing, price, mileage, title, source, and freshness.",
      leftOpen: "vehicle_id on a shipment or logistics row is still free text. Ids are not issued here.",
    },
    {
      id: "market",
      title: "Vehicle data refresh",
      tag: "Unknown",
      holds: "Scheduled refresh, tiers, search, price history, and cache health.",
      leftOpen: "MarketCheck is not connected. Storage rights are not confirmed.",
    },
    {
      id: "lenders",
      title: "Lender registry",
      tag: "Unknown",
      holds: "Buy box, funding steps, stipulations, and economics, with versions.",
      leftOpen: "Westlake and Credit Acceptance are candidates only. No allowlisted URL and no application state.",
    },
    {
      id: "intake",
      title: "Intake, verification, consent",
      tag: "Open",
      holds: "One lead across Maya and the web, expiring contact checks, and separate consents.",
      leftOpen: "Leads are still name, email, phone, and a free-text stage. No consent record.",
    },
    {
      id: "marketing",
      title: "Domestic marketing",
      tag: "Off",
      holds: "Ad, vehicle, down payment, unique link, and funnel. Publishing stays off.",
      leftOpen: "Campaigns on this desk are proposals. Approving one does not publish.",
    },
    {
      id: "deal",
      title: "Transaction log",
      tag: "Open",
      holds: "Quote, referral, funding, and delivery as events. tbl_transactions is not created.",
      leftOpen: "Workflow logs are desk writes, not a deal file. Deposits stay off.",
    },
    {
      id: "voice",
      title: "Maya on the phone",
      tag: "Off",
      holds: "Inbound disclosure, vehicle read-back, and a human handoff.",
      leftOpen: "Calls are a manual log. No codes, tax ids, or lender documents.",
    },
    {
      id: "later",
      title: "FirstCap, Eproovd, export, marketplace",
      tag: "Deferred",
      holds: "Loan history, Nigeria release rules, and a marketplace flag defaulting off.",
      leftOpen: "Not activated. Do not collect loan or credit fields for a purpose that is not approved.",
    },
  ],
  prompt: [
    "Who issues the conditional decision in the pilot: a lender page we only link to, or a result we receive?",
    "Are the five PAP vehicles the only stock, with every other car sourced after a decision?",
    "Is the click a Carshipy page or a PAP page marked Powered by Carshipy?",
    "Which counsel and which lender must sign a down-payment or credit claim before an ad exists?",
    "Does PAP collect employment and income, or only the lender site?",
    "Customer-facing Maya does not read the lender registry. Finance prep stays an internal Maya duty under Randolph until you split permissions.",
    "Are Twilio and Amazon SES allowed for codes and mail, or is the pilot staff-only?",
  ],
};

const betterdealtv: CrmUpgrade = {
  slug: "betterdealtv",
  title: "BetterDealTV upgrade space",
  boundary:
    "This book stays public media. The domestic financing pilot does not put vehicles, lenders, or shipments here.",
  spaces: [
    {
      id: "media",
      title: "Public accounts",
      tag: "Open",
      holds: "YouTube, Instagram, TikTok, and the website, as already read.",
      leftOpen: "No private insights, no ad spend, and no lender conversion on this desk.",
    },
    {
      id: "pap-ads",
      title: "PAP vehicle ads",
      tag: "Off",
      holds: "Vehicle creatives, if they are ever measured.",
      leftOpen: "Those belong on Carshipy after approval. Nothing is filed from here.",
    },
  ],
  prompt: [
    "Confirm BetterDealTV is outside the Alabama ten-lead pilot.",
    "If a Carshipy ad ever uses a BetterDealTV clip, who approves the clip, and where is the cost recorded?",
  ],
};

const logistics: CrmUpgrade = {
  slug: "associate-logistics",
  title: "Associate Logistics upgrade space",
  boundary:
    "Inland US movement stays a workspace module. Carrier dispatch and export pickup are not activated.",
  spaces: [
    {
      id: "inland",
      title: "Inland leg",
      tag: "Deferred",
      holds: "Carrier quote, dispatch, and proof of delivery for a PAP vehicle id.",
      leftOpen: "No carrier account, no quote, and no proof of delivery.",
    },
    {
      id: "export",
      title: "Export pickup",
      tag: "Deferred",
      holds: "Yard release toward a port, only inside a written authority.",
      leftOpen: "Ports and shipments already live on Carshipy. This module does not book them.",
    },
  ],
  prompt: [
    "Is Associate Logistics the inland carrier for PAP deliveries, or a separate book?",
    "Who is allowed to release a vehicle, and which payment check must pass first?",
  ],
};

const workspace: CrmUpgrade = {
  slug: "*",
  title: "Workspace upgrade space",
  boundary: "This module is not on the live Carshipy gateway. Do not treat notes here as dealer, lender, or vehicle records.",
  spaces: [
    {
      id: "book",
      title: "Own book",
      tag: "Open",
      holds: "A name and a focus until the module has its own tables.",
      leftOpen: "No tenant, no vehicle id, and no lender row.",
    },
  ],
  prompt: [
    "What does this module record that Carshipy, BetterDealTV, and Associate Logistics do not?",
    "Should it stay in this browser, or does it need a live table of its own?",
  ],
};

export function upgradeFor(slug: string): CrmUpgrade {
  if (slug === "carshipy") return carshipy;
  if (slug === "betterdealtv") return betterdealtv;
  if (slug === "associate-logistics") return logistics;
  return { ...workspace, slug };
}
