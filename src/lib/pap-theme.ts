export type PapThemeId = "showroom" | "midnight" | "ivory" | "signal" | "coast" | "lagos";

export type PapTheme = {
  id: PapThemeId;
  name: string;
  note: string;
  ink: string;
  accent: string;
  page: string;
  muted: string;
  onAccent: string;
};

export type PapBook = {
  theme: PapThemeId;
  phone: string;
  city: string;
  camryTitle: string;
  camryNote: string;
  downAmount: number;
  prequalTitle: string;
  sourceTitle: string;
  nigeriaTitle: string;
  corollaPrice: string;
  camryPrice: string;
  applyLabel: string;
};

export const PAP_THEMES: PapTheme[] = [
  { id: "showroom", name: "Showroom", note: "Navy, red, and the light floor from the boards.", ink: "#0B2B55", accent: "#E10600", page: "#F3F5F8", muted: "#5c6b82", onAccent: "#ffffff" },
  { id: "midnight", name: "Midnight", note: "Near-black header and a brass action.", ink: "#16130f", accent: "#c4a574", page: "#f3efe8", muted: "#6d645b", onAccent: "#1c1814" },
  { id: "ivory", name: "Ivory", note: "Warm paper, brown header, clay action.", ink: "#3f2a22", accent: "#9a3412", page: "#f6f1e8", muted: "#6f675e", onAccent: "#fffaf5" },
  { id: "signal", name: "Signal", note: "Black header, white page, one red action.", ink: "#111111", accent: "#e11d2e", page: "#fafafa", muted: "#525252", onAccent: "#ffffff" },
  { id: "coast", name: "Coast", note: "Deep water header and a teal action.", ink: "#16324f", accent: "#0f766e", page: "#eef3f6", muted: "#5c7284", onAccent: "#ffffff" },
  { id: "lagos", name: "Lagos", note: "Night blue header and a green naira action.", ink: "#06203a", accent: "#16803c", page: "#f3f7f4", muted: "#4d6256", onAccent: "#ffffff" },
];

export function papTheme(id: PapThemeId) {
  return PAP_THEMES.find((item) => item.id === id) ?? PAP_THEMES[0];
}

export function emptyPap(): PapBook {
  return {
    theme: "showroom",
    phone: "(334) 555-0199",
    city: "Montgomery, AL",
    camryTitle: "2018 Toyota Camry SE",
    camryNote: "Example · 2018 · under 100,000 miles · not sitting on a lot",
    downAmount: 2500,
    prequalTitle: "Get pre-qualified today",
    sourceTitle: "Looking for a specific vehicle?",
    nigeriaTitle: "Quality U.S. vehicles delivered to Nigeria",
    corollaPrice: "₦27,500,000",
    camryPrice: "₦39,500,000",
    applyLabel: "Apply now",
  };
}

export function papMayaReply(text: string, book: PapBook, topic = "") {
  const q = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const down = book.downAmount.toLocaleString("en-US");
  const greet = /^(hi|hey|hello|yo+|yoo+|sup|good morning|good afternoon|good evening|howdy)$/.test(q);

  if (/human|real person|manager|someone else|are you (a )?(bot|ai|real)|robot/.test(q)) {
    return { text: `I'm Maya at the store. If you'd rather talk by phone, call ${book.phone}. We're in ${book.city}.`, topic: topic || "hello" };
  }
  if (/phone|number|call me|address|where are you|location|hours|open today|montgomery/.test(q)) {
    return { text: `Store line is ${book.phone}, ${book.city}. I don't have a walk-in time to promise. Leave your number on the form and someone calls you.`, topic: "hello" };
  }
  if (greet && !topic) {
    return { text: "Hi, this is Maya at Premier Auto Plus. What can I help you with?", topic: "hello" };
  }
  if (greet) {
    return { text: "I'm here. Are we talking about a car, a trade, or Nigeria?", topic };
  }
  if (/thank/.test(q)) {
    return { text: "You're welcome. Anything else before you go?", topic: topic || "hello" };
  }

  if (/nigeria|naira|lagos|abuja|port harcourt|ship|export/.test(q) || (topic === "nigeria" && /price|how much|cost|pay|when|how long|corolla|camry/.test(q))) {
    if (/how long|when|weeks|days|arrive/.test(q)) {
      return { text: "I can't give you a delivery date from here. After the form, someone confirms the car and the ship before anything is booked.", topic: "nigeria" };
    }
    if (/price|how much|cost|pay|naira|corolla|camry/.test(q)) {
      return { text: `The Corolla example is ${book.corollaPrice}. The Camry example is ${book.camryPrice}. Both include a shipping estimate, and both get confirmed in naira before you pay.`, topic: "nigeria" };
    }
    return { text: "Cash in naira, shipped toward Lagos. The prices on the page are examples, not cars we are holding. Corolla or Camry?", topic: "nigeria" };
  }

  if (/trade|my car|sell my|upgrade/.test(q)) {
    return { text: "For a trade, open Trade-ins and put the year, miles, and condition. We don't name a price until someone has actually looked at the car.", topic: "trade" };
  }

  if (/credit|score|approv|denied|prequal|pre qual|lender|westlake|hard pull|soft pull|impact/.test(q)) {
    return { text: "We don't pull your credit on this form, and it is not an approval. You can put your own estimate. A person calls before any lender is contacted.", topic: "finance" };
  }

  if (/how long|how does|what happens|next step|after i|process|minutes|steps/.test(q)) {
    return { text: "Four steps. Your name, the car you want, your numbers, then review. After you send it, someone from the store calls. The car is not held, and no lender has been asked yet.", topic: "finance" };
  }

  if (/down|monthly|afford|payment|2500|2 500/.test(q) || (topic === "price" && /how much|what about|is that/.test(q))) {
    return { text: `$${down} down is only the example on the ${book.camryTitle} card. In Finance First you set your own down payment and monthly number. A lender has not priced a car yet.`, topic: "price" };
  }

  if (/corolla/.test(q)) {
    return { text: `The Corolla is the Nigeria example, about ${book.corollaPrice} with shipping estimated in. It is not at the store in ${book.city}.`, topic: "nigeria" };
  }
  if (/camry/.test(q) || (topic === "car" && /^(yes|yeah|yep|sure|that one|the first|ok|okay)$/.test(q))) {
    return { text: `${book.camryTitle} is the example, about $${down} down. Not a payment offer, and not a car we have on the lot. I can point you at Finance First with that filled in, or you can name a different car.`, topic: "car" };
  }
  if (/\b(car|sedan|vehicle)\b/.test(q)) {
    return { text: `If you mean the one on the page, that's a ${book.camryTitle}, and it's an example. Tell me if you want that, or a different make. We source it after you apply. Nothing is reserved.`, topic: "car" };
  }
  if (/suv|truck|van|honda|ford|toyota|nissan|hyundai|chevy|chevrolet/.test(q)) {
    return { text: "We can look for that. It does not have to be the car in the photo. Put the make in Finance First and we start looking after you send it.", topic: "car" };
  }

  if (/warranty|title|papers|documents|insurance|registration/.test(q)) {
    return { text: "I won't guess at the paperwork. The person who calls you goes through title and what has to be signed once a car is actually being sourced.", topic: topic || "hello" };
  }
  if (/^(no|nope|nah)$/.test(q)) {
    return { text: "Okay. What are you hoping to drive, then?", topic: "car" };
  }
  if (/financ|apply|get started|sign up|qualify/.test(q)) {
    return { text: "Open Financing. Name and ZIP first, then the car, then your numbers. I'll stay here if a box is confusing.", topic: "finance" };
  }

  return { text: "Say a bit more for me. A car you want, a trade-in, or a car shipped to Nigeria?", topic: topic || "hello" };
}
