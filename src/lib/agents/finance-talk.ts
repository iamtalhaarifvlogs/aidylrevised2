import { fundedCount, type FinanceBook, type FinanceFile, type LenderProfile } from "../finance.ts";

export type FinanceTopic = "desk" | "ads" | "lenders" | "auctions" | "files" | "prep" | "claims";

const LENDER =
  /\b(westlake|credit acceptance|exeter|santander|ally financial|capital one|global lending|american credit acceptance|consumer portfolio|flagship|united auto credit|td auto|chase auto)\b/i;
const AUCTION =
  /\b(openlane|manheim|adesa|acv|copart|iaa|america'?s auto|smartauction|eblock|carmax auction|aucnet|autorola|ritchie)\b|\bbca\b/i;
const DESK =
  /\b(financing desk|financing side|financing pilot|domestic financing|finance prep|buy[- ]?box|pre-?qual|facebook marketplace|landing page|firstcap|eproovd|premier auto|\bpap\b|phase 1|ten funded|10 funded|tbl_transactions)\b/i;

export function wantsFinanceTalk(text: string) {
  return LENDER.test(text) || AUCTION.test(text) || DESK.test(text) || /\b(down payment|camry)\b/i.test(text) && /\b(ad|ads|facebook|landing|campaign|publish|claim)\b/i.test(text);
}

export function financeConversation(input: {
  kind: "maya" | "randolph" | "specialist";
  text: string;
  book: FinanceBook;
  operator: string;
  topic?: FinanceTopic;
  follow?: boolean;
}): { text: string; topic: FinanceTopic } | null {
  const follow = Boolean(input.follow && input.topic);
  if (!follow && !wantsFinanceTalk(input.text)) return null;
  if (follow && /^(add|create|new|update|delete|remove|report|pdf)\b/i.test(input.text.trim())) return null;

  const topic = topicOf(input.text, input.topic ?? "desk");
  const you = input.operator && input.operator.toLowerCase() !== "admin" ? input.operator : "";
  if (follow && !wantsFinanceTalk(input.text)) {
    return { text: stayWith(input.kind, topic, input.text, you), topic };
  }
  const book = input.book;
  const facts = snapshot(book, input.text);
  const voice = input.kind === "maya" ? maya(topic, facts, you) : randolph(topic, facts, you);
  return { text: voice, topic };
}

type Snap = ReturnType<typeof snapshot>;

function topicOf(text: string, fallback: FinanceTopic): FinanceTopic {
  if (/\b(buy[- ]?box|finance prep|match)\b/i.test(text)) return "prep";
  if (/\b(no credit|credit impact|claim|disclosure|counsel|\$|down payment)\b/i.test(text) && /\b(ad|ads|facebook|say|claim|publish)\b/i.test(text)) return "claims";
  if (AUCTION.test(text)) return "auctions";
  if (LENDER.test(text) || /\b(lender|underwriting|stipulation)\b/i.test(text)) return "lenders";
  if (/\b(file|files|customer|pre-?qual|funded|transaction)\b/i.test(text)) return "files";
  if (/\b(ad|ads|camry|facebook|landing|publish)\b/i.test(text)) return "ads";
  return fallback;
}

function stayWith(kind: "maya" | "randolph" | "specialist", topic: FinanceTopic, _text: string, you: string) {
  const who = you ? `${you}, ` : "";
  const seat = kind === "maya" ? "I haven't left the financing side." : "I'm still on the pilot with you, not back on a generic report.";
  const ask =
    topic === "lenders"
      ? "Which lender?"
      : topic === "auctions"
        ? "Which house?"
        : topic === "ads" || topic === "claims"
          ? "We can look at the words. I won't bless a claim from here."
          : topic === "files"
            ? "Whose file?"
            : topic === "prep"
              ? "Which lender, and what's the rule?"
              : "The ad, the lender, or the person?";
  return `${who}${seat} ${ask}`;
}

function snapshot(book: FinanceBook, text: string) {
  const funded = fundedCount(book.files);
  const blankLenders = book.lenders.filter((lender) => !lender.buyBox.trim());
  const phase1 = book.lenders.filter((lender) => lender.phase1);
  const namedLender = bestName(book.lenders, text, (lender) => lender.name);
  const namedAuction = bestName(book.auctions, text, (house) => house.name);
  const namedFile = bestName(book.files, text, (file) => file.customer);
  const camry = book.ads.find((ad) => /camry/i.test(ad.vehicle)) ?? book.ads[0];
  return { funded, files: book.files.length, blankLenders: blankLenders.length, lenders: book.lenders.length, phase1, namedLender, namedAuction, namedFile, camry, auctions: book.auctions.length };
}

function bestName<T>(items: T[], text: string, nameOf: (item: T) => string) {
  const hay = text.toLowerCase();
  let best: T | undefined;
  let len = 0;
  for (const item of items) {
    const name = nameOf(item).trim();
    if (name.length > len && hay.includes(name.toLowerCase())) {
      best = item;
      len = name.length;
    }
  }
  if (best) return best;
  for (const item of items) {
    if (phraseHit(hay, nameOf(item))) return item;
  }
  return undefined;
}

function phraseHit(text: string, phrase: string) {
  const token = phrase.trim().split(/\s+/)[0]?.replace(/[^a-z0-9]/gi, "") ?? "";
  if (token.length < 4) return false;
  if (/^(credit|capital|consumer|united|global|american|chase|auto|finance)$/i.test(token)) return false;
  return new RegExp(`\\b${token}\\b`, "i").test(text);
}

function clip(value: string) {
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > 140 ? `${clean.slice(0, 140)}…` : clean;
}

function maya(topic: FinanceTopic, facts: Snap, you: string) {
  const name = you ? `${you}, ` : "";
  if (topic === "lenders") return mayaLenders(facts, name);
  if (topic === "auctions") return mayaAuctions(facts, name);
  if (topic === "ads" || topic === "claims") return mayaAds(facts, name, topic === "claims");
  if (topic === "files") return mayaFiles(facts, name);
  if (topic === "prep") return mayaPrep(facts, name);
  return `${name}This isn't the export book. Ad, then the vehicle page, then whatever the lender actually said. I have ${facts.files} file${facts.files === 1 ? "" : "s"} and ${facts.funded} marked funded. Westlake and Credit Acceptance aren't connected. Where do you want to start?`;
}

function randolph(topic: FinanceTopic, facts: Snap, you: string) {
  const name = you ? `${you}, ` : "";
  if (topic === "lenders") return randolphLenders(facts, name);
  if (topic === "auctions") return randolphAuctions(facts, name);
  if (topic === "ads" || topic === "claims") return randolphAds(facts, name);
  if (topic === "files") return randolphFiles(facts, name);
  if (topic === "prep") return `${name}That's Maya's job, and it isn't a credit desk. ${facts.blankLenders} of ${facts.lenders} buy boxes are empty. Empty means we don't know. Want to write one lender's rule?`;
  return `${name}Ten funded files is the point, so we learn the workflow. I see ${facts.funded} funded and ${facts.files} on the desk. I won't treat a typed note as Westlake's system. What feels fuzzy?`;
}

function mayaLenders(facts: Snap, name: string) {
  const lender = facts.namedLender;
  if (!lender) {
    return `${name}Westlake and Credit Acceptance are the two I'd start with. Neither is connected, and ${facts.blankLenders} buy boxes are still empty. Tell me what one of them actually requires. I won't send them anyone from here.`;
  }
  return lenderCard(name, lender, true);
}

function randolphLenders(facts: Snap, name: string) {
  const lender = facts.namedLender;
  if (!lender) {
    return `${name}Westlake and Credit Acceptance are candidates, not a connection. A note on the card is not their system. ${facts.blankLenders} buy boxes are empty. Who have you actually spoken to?`;
  }
  return lenderCard(name, lender, false);
}

function lenderCard(name: string, lender: LenderProfile, mayaVoice: boolean) {
  const box = clip(lender.buyBox);
  const stip = clip(lender.stipulations);
  const funding = clip(lender.funding);
  const econ = clip(lender.economics);
  const written = [
    box ? `Buy box: ${box}` : "",
    stip ? `Stipulations: ${stip}` : "",
    funding ? `Funding: ${funding}` : "",
    econ ? `Economics: ${econ}` : "",
  ].filter(Boolean);
  const blanks = [box ? "" : "buy box", stip ? "" : "stipulations", funding ? "" : "funding steps", econ ? "" : "economics"].filter(Boolean);
  if (mayaVoice) {
    return `${name}${lender.name} is on the card${lender.phase1 ? ", phase one" : ""}. I still cannot call them. ${written.length ? written[0] : "Nothing written yet."} ${blanks.length ? `Still blank: ${blanks.join(", ")}.` : "That's your note, not their system."} What did they actually say?`;
  }
  return `${name}${lender.name}'s card is a note, not their system. ${written.length ? written[0] : "It's empty."} What did they say that isn't on it?`;
}

function mayaAuctions(facts: Snap, name: string) {
  const house = facts.namedAuction;
  if (!house) {
    return `${name}Those houses are a directory. None of them are logged in. Tell me which one you actually walked.`;
  }
  const notes = clip(house.notes);
  return `${name}${house.name} is ${house.region}, and it isn't connected. ${notes ? `Your note: ${notes}` : "No note yet, so I won't recommend it."} What did you see?`;
}

function randolphAuctions(facts: Snap, name: string) {
  const house = facts.namedAuction;
  const who = house ? house.name : "those auctions";
  return `${name}${who} can wait. ${facts.auctions} houses are listed, and none are connected. Which one is actually in play?`;
}

function mayaAds(facts: Snap, name: string, claims: boolean) {
  const ad = facts.camry;
  if (!ad) return `${name}There is no vehicle ad on the financing side yet. We can talk the shape of one — a car, a down payment, a link to that car — but I will not draft a credit claim while we chat.`;
  const money = ad.downPayment ? `$${Number(ad.downPayment).toLocaleString("en-US")}` : "no down payment";
  if (claims) {
    return `${name}I wouldn't say "no credit impact" until counsel and the lender have both signed it. The ${ad.vehicle} page is a ${ad.status}. ${money} down is an example, not a promise. What are you willing to say out loud?`;
  }
  return `${name}The ${ad.vehicle} ad is a ${ad.status}, ${money} down. Approving it on the desk still does not post it to Facebook. Is ${money} a number you'll stand behind?`;
}

function randolphAds(facts: Snap, name: string) {
  const ad = facts.camry;
  if (!ad) return `${name}No ad is on the desk. Good. We don't invent one in chat and call it live.`;
  return `${name}Leave the ${ad.vehicle} ad as a ${ad.status}. A down-payment line needs the lender and counsel. I won't bless it from here. Are we editing the words?`;
}

function mayaFiles(facts: Snap, name: string) {
  const file = facts.namedFile;
  if (!file) {
    return `${name}${facts.files} file${facts.files === 1 ? "" : "s"}, ${facts.funded} marked funded. A page submit is not a lender decision. Whose name are we on?`;
  }
  return fileTalk(name, file, true);
}

function randolphFiles(facts: Snap, name: string) {
  const file = facts.namedFile;
  if (!file) {
    return `${name}${facts.funded} of 10 are marked funded, out of ${facts.files} files. That's a status someone chose, not cash I've seen. Got a real file?`;
  }
  return fileTalk(name, file, false);
}

function fileTalk(name: string, file: FinanceFile, mayaVoice: boolean) {
  const state = file.lenderState === "none" ? "no lender decision recorded" : `lender state "${file.lenderState}"`;
  if (mayaVoice) {
    return `${name}${file.customer} is at ${file.stage}. They want ${file.vehicleWanted || "a vehicle that isn't named"}. ${state}. ${file.lenderNote ? clip(file.lenderNote) : "No note of what the lender said."} What do you know that isn't on the file?`;
  }
  return `${name}${file.customer}, stage ${file.stage}, ${state}. If that's hope, say so. I'm not turning FirstCap on for this.`;
}

function mayaPrep(facts: Snap, name: string) {
  return `${name}Finance Prep is me reading the cards. ${facts.blankLenders} have no buy box, so those get no hint. I won't swap the car. Want to do Westlake's rule first?`;
}
