export function phoneFinanceTalk(kind: "maya" | "randolph" | "specialist", text: string): string | null {
  const lower = text.toLowerCase();
  const hit =
    /westlake|credit acceptance|buy[- ]?box|pre-?qual|finance prep|manheim|openlane|adesa|copart|firstcap|eproovd|financing desk|facebook marketplace/.test(lower) ||
    (/camry|down payment/.test(lower) && /ad|facebook|landing|publish|claim/.test(lower));
  if (!hit) return null;
  if (kind === "maya") {
    if (/westlake|credit acceptance|lender|buy[- ]?box/.test(lower)) {
      return "I'll talk Westlake and Credit Acceptance with you, and I won't dress it up. They are phase-one candidates. This phone cannot see their cards, and neither of them is connected. A blank buy box is not a yes. Tell me what they actually said in the room — vehicles, down payment, stipulations — and I'll reason from that. I will not send them a customer from here.";
    }
    if (/manheim|openlane|adesa|copart|acv|auction/.test(lower)) {
      return "Those auction names are a directory, not a login. I can't see Manheim's lane from this phone, and I won't invent a car that is available. If you walked one this week, tell me the house and what you saw. I still won't bid, and I won't swap the vehicle the customer asked for.";
    }
    return "The financing side is a conversation, not a command. The Camry page can be a draft. Submitting it does not pull credit and does not tell a lender. Approving an ad on the desk still does not post it to Facebook. FirstCap and Eproovd stay off. What do you want to think through — the words in the ad, the lender, or a real customer?";
  }
  if (/westlake|credit acceptance|lender/.test(lower)) {
    return "I'll stay on this with you. Westlake and Credit Acceptance are not integrated, so a typed status is not their system talking. I won't let Maya, or you, treat a blank buy box as a match. Who have you actually spoken to, and what did they refuse?";
  }
  return "The pilot is ten funded files so we learn the workflow. I will not turn that into a forecast, and I will not bless a down-payment claim or a 'no credit impact' line from this phone. Maya can talk the file. I stop the claim. The live cards are on the web Financing side. Where do you feel exposed?";
}
