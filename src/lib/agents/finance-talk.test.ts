import assert from "node:assert/strict";
import { emptyFinanceBook } from "../finance.ts";
import { financeConversation } from "./finance-talk.ts";

const book = emptyFinanceBook();
book.lenders = book.lenders.map((lender) =>
  lender.name === "Westlake" ? { ...lender, buyBox: "Camry sedans with about 2500 down" } : lender,
);

const maya = financeConversation({
  kind: "maya",
  text: "What can you actually say about Westlake today?",
  book,
  operator: "Admin",
});
assert.ok(maya);
assert.match(maya.text, /not/i);
assert.match(maya.text, /Camry sedans/);
assert.equal(maya.topic, "lenders");
assert.doesNotMatch(maya.text, /approved for/i);

const quiet = financeConversation({
  kind: "randolph",
  text: "Add a lead named Ada",
  book,
  operator: "Admin",
});
assert.equal(quiet, null);

const follow = financeConversation({
  kind: "randolph",
  text: "yeah keep going",
  book,
  operator: "John",
  topic: "ads",
  follow: true,
});
assert.ok(follow);
assert.match(follow.text, /John/);
assert.match(follow.text, /won't bless/i);

const ad = financeConversation({
  kind: "maya",
  text: "Talk me through the Camry ad before we publish anything",
  book,
  operator: "Admin",
});
assert.ok(ad);
assert.match(ad.text, /draft/i);
assert.match(ad.text, /does not post it to Facebook/i);
console.log("finance talk ok");
