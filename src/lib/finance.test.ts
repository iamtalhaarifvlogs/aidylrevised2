import assert from "node:assert/strict";
import { emptyFinanceBook, financePrep, newFile } from "./finance.ts";

const book = emptyFinanceBook();
const file = newFile({
  customer: "Ada",
  phone: "205-555-0100",
  email: "ada@example.com",
  vehicleWanted: "2019 Toyota Camry",
  budget: "18000",
  downPayment: "2500",
  adId: "ad-camry-2019",
  by: "Ada",
});

const blank = financePrep(file, book);
assert.equal(blank.lines.some((line) => line.tone === "blank"), true);
assert.equal(blank.lenderId, "");

const declined = financePrep({ ...file, lenderState: "declined" }, book);
assert.equal(declined.lines[0]?.tone, "block");
assert.equal(declined.auctionId, "");

const filled = {
  ...book,
  lenders: book.lenders.map((lender) =>
    lender.name === "Westlake" ? { ...lender, buyBox: "Camry sedans, down payment around 2500" } : lender,
  ),
  auctions: book.auctions.map((house) =>
    house.name === "Manheim" ? { ...house, notes: "Camry units seen this week" } : house,
  ),
};
const match = financePrep(file, filled);
assert.equal(match.lenderId, "westlake");
assert.equal(match.auctionId, "manheim");
assert.equal(match.lines.some((line) => /credit decision/i.test(line.text)), true);
console.log("finance prep ok");
