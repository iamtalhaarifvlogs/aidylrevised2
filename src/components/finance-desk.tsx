import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  FINANCE_STAGES,
  LENDER_STATES,
  adStats,
  financeEvent,
  financePrep,
  fundedCount,
  slugCode,
  type FinanceAd,
  type FinanceBook,
  type FinanceFile,
  type FinanceStage,
  type LenderState,
} from "@/lib/finance";
import { blankActivity, useAidyl } from "@/lib/store";
import { money } from "@/lib/utils";

const VIEWS = ["Flow", "Ads", "Lenders", "Auctions", "Files"] as const;
type View = (typeof VIEWS)[number];

export function FinanceDesk() {
  const book = useAidyl((s) => s.finance);
  const setFinance = useAidyl((s) => s.setFinance);
  const pushActivity = useAidyl((s) => s.pushActivity);
  const operator = useAidyl((s) => s.operatorName);
  const [view, setView] = useState<View>("Flow");
  const [fileId, setFileId] = useState("");
  const funded = fundedCount(book.files);

  function save(next: FinanceBook, message: string) {
    setFinance(next);
    pushActivity(blankActivity({
      crm: "carshipy",
      table: "tbl_transactions",
      action: "finance",
      message,
      performedBy: operator || "Admin",
      status: "success",
      agent: "maya",
    }));
  }

  function draft(next: FinanceBook) {
    setFinance(next);
  }

  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">Carshipy domestic financing · Phase 1</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl leading-none md:text-5xl">Marketing and financing</h1>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Facebook ad to a logged file. Westlake and Credit Acceptance are the phase-one lenders. Their APIs are not connected, so a person records every decision. FirstCap and Eproovd stay off. Approving an ad does not publish it.
      </p>
      <p className="mt-4 text-sm">
        Funded files <span className="font-display text-2xl tabular-nums">{funded}</span>
        <span className="text-muted"> / 10</span>
        <span className="ml-3 text-muted">Desk count only. A file is funded when someone sets that lender state.</span>
      </p>

      <div className="mt-6 flex gap-2 overflow-x-auto">
        {VIEWS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setView(item)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm ${view === item ? "bg-ink text-paper" : "border border-line bg-surface"}`}
          >
            {item}
          </button>
        ))}
      </div>

      <ol className="mt-4 flex gap-2 overflow-x-auto text-xs">
        {FINANCE_STAGES.map((stage) => (
          <li key={stage.id} className="shrink-0 rounded-full border border-line bg-surface px-3 py-2">
            {stage.short}{" "}
            <span className="tabular-nums text-muted">
              {stage.id === "acquisition" ? book.ads.length : book.files.filter((file) => file.stage === stage.id).length}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-6">
        {view === "Flow" ? <Flow book={book} /> : null}
        {view === "Ads" ? <Ads book={book} save={save} /> : null}
        {view === "Lenders" ? <Lenders book={book} draft={draft} /> : null}
        {view === "Auctions" ? <Auctions book={book} draft={draft} /> : null}
        {view === "Files" ? <Files book={book} save={save} draft={draft} operator={operator || "Admin"} fileId={fileId} setFileId={setFileId} /> : null}
      </div>
    </main>
  );
}

function Flow({ book }: { book: FinanceBook }) {
  return (
    <div className="grid gap-3 lg:grid-cols-5">
      {FINANCE_STAGES.map((stage) => (
        <article key={stage.id} className="rounded-xl border border-line bg-surface p-4">
          <h2 className="font-display text-xl leading-tight">{stage.label}</h2>
          <p className="mt-2 text-sm text-muted">{stageCopy(stage.id)}</p>
        </article>
      ))}
    </div>
  );
}

function stageCopy(stage: FinanceStage) {
  if (stage === "acquisition") return "A vehicle ad with a down payment and a unique Carshipy link. Phase 1 is typed here. Nothing is posted to Facebook.";
  if (stage === "prequal") return "The landing form stores what the customer typed. It does not pull credit. A person types the lender's conditional decision afterward.";
  if (stage === "sourcing") return "Finance Prep reads the buy box you wrote and the auction notes you wrote. It does not buy a car or substitute one.";
  if (stage === "execution") return "Premier Auto Plus is where the purchase is executed. This desk only records that you confirmed eligibility and noted the contract and delivery.";
  return "Each file keeps its own timeline. The live gateway does not have tbl_transactions yet, so these rows stay on this desk.";
}

function Ads({ book, save }: { book: FinanceBook; save: (next: FinanceBook, message: string) => void }) {
  const [vehicle, setVehicle] = useState("");
  const [down, setDown] = useState("");
  const [spend, setSpend] = useState("");

  function add(e: FormEvent) {
    e.preventDefault();
    if (!vehicle.trim()) return;
    const code = slugCode(vehicle, book.ads.map((ad) => ad.code));
    const ad: FinanceAd = {
      id: `ad-${code}`,
      code,
      vehicle: vehicle.trim(),
      downPayment: down.trim(),
      spend: spend.trim(),
      status: "draft",
      createdAt: new Date().toISOString(),
    };
    save({ ...book, ads: [ad, ...book.ads] }, `Ad draft ${ad.vehicle} saved. Not published.`);
    setVehicle("");
    setDown("");
    setSpend("");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <ul className="space-y-3">
        {book.ads.map((ad) => {
          const stats = adStats(ad, book.files);
          return (
            <li key={ad.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">{ad.vehicle}</h2>
                  <p className="text-sm text-muted">{ad.downPayment ? `${money(ad.downPayment)} down` : "Down payment not set"} · {ad.status}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(["draft", "approved", "paused"] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => save({
                        ...book,
                        ads: book.ads.map((item) => (item.id === ad.id ? { ...item, status } : item)),
                      }, `${ad.vehicle} marked ${status}. Facebook was not contacted.`)}
                      className={`rounded-full px-3 py-1 text-xs ${ad.status === status ? "bg-ink text-paper" : "border border-line"}`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-sm">
                <Link to="/offer/$code" params={{ code: ad.code }} className="text-brass">Open the vehicle page</Link>
                <span className="text-muted"> · /offer/{ad.code}</span>
              </p>
              <p className="mt-2 text-sm text-muted">
                {stats.submits} landing {stats.submits === 1 ? "submit" : "submits"} · {stats.funded} funded
                {stats.cost == null ? " · acquisition cost not calculated (no spend, or no submits)" : ` · ${money(stats.cost)} per submit from the spend you typed`}
              </p>
            </li>
          );
        })}
      </ul>
      <form onSubmit={add} className="h-fit rounded-xl border border-line bg-surface p-4">
        <h2 className="font-display text-2xl">Manual ad</h2>
        <p className="mt-1 text-sm text-muted">Phase 1. Phase 2 would generate these. It is not built.</p>
        <label className="mt-3 block text-sm">Vehicle
          <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
        </label>
        <label className="mt-3 block text-sm">Down payment
          <input value={down} onChange={(e) => setDown(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
        </label>
        <label className="mt-3 block text-sm">Spend, if you know it
          <input value={spend} onChange={(e) => setSpend(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
        </label>
        <button className="mt-3 rounded-full bg-ink px-4 py-2 text-sm text-paper">Save draft</button>
      </form>
    </div>
  );
}

function Lenders({ book, draft }: { book: FinanceBook; draft: (next: FinanceBook) => void }) {
  const [id, setId] = useState(book.lenders.find((item) => item.phase1)?.id ?? book.lenders[0]?.id ?? "");
  const lender = book.lenders.find((item) => item.id === id);

  function patch(partial: Partial<FinanceBook["lenders"][number]>) {
    if (!lender) return;
    draft({
      ...book,
      lenders: book.lenders.map((item) => (item.id === lender.id ? { ...item, ...partial, updatedAt: new Date().toISOString() } : item)),
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <ul className="space-y-1">
        {book.lenders.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => setId(item.id)} className={`w-full rounded-md px-3 py-2 text-left text-sm ${item.id === id ? "bg-ink text-paper" : "hover:bg-brass-soft"}`}>
              {item.name}
              {item.phase1 ? <span className="ml-2 text-xs opacity-70">Phase 1</span> : null}
            </button>
          </li>
        ))}
      </ul>
      {lender ? (
        <form className="rounded-xl border border-line bg-surface p-4" onSubmit={(e) => e.preventDefault()}>
          <h2 className="font-display text-2xl">{lender.name}</h2>
          <p className="mt-1 text-sm text-muted">Buy box, funding, stipulations, and economics. Blank means unknown. This is not a live connection.</p>
          {(["buyBox", "funding", "stipulations", "economics"] as const).map((key) => (
            <label key={key} className="mt-3 block text-sm capitalize">
              {key === "buyBox" ? "Buy box" : key}
              <textarea
                value={lender[key]}
                onChange={(e) => patch({ [key]: e.target.value })}
                rows={3}
                className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2"
              />
            </label>
          ))}
        </form>
      ) : null}
    </div>
  );
}

function Auctions({ book, draft }: { book: FinanceBook; draft: (next: FinanceBook) => void }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {book.auctions.map((house) => (
        <li key={house.id} className="rounded-xl border border-line bg-surface p-4">
          <h2 className="font-display text-xl">{house.name}</h2>
          <p className="text-xs text-muted">{house.region} · not connected</p>
          <label className="mt-3 block text-sm">Notes for sourcing
            <textarea
              value={house.notes}
              rows={3}
              onChange={(e) => draft({
                ...book,
                auctions: book.auctions.map((item) => (item.id === house.id ? { ...item, notes: e.target.value } : item)),
              })}
              className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2"
            />
          </label>
        </li>
      ))}
    </ul>
  );
}

function Files({
  book,
  save,
  draft,
  operator,
  fileId,
  setFileId,
}: {
  book: FinanceBook;
  save: (next: FinanceBook, message: string) => void;
  draft: (next: FinanceBook) => void;
  operator: string;
  fileId: string;
  setFileId: (id: string) => void;
}) {
  const file = book.files.find((item) => item.id === fileId) ?? book.files[0];

  function patch(next: FinanceFile, message: string) {
    save({ ...book, files: book.files.map((item) => (item.id === next.id ? next : item)) }, message);
  }

  if (!file) {
    return <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-sm text-muted">No files yet. Open a vehicle page from Ads and submit the pre-qualification form. That creates the first file.</p>;
  }

  const prep = financePrep(file, book);
  const lenderName = book.lenders.find((item) => item.id === file.lenderId)?.name;

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <ul className="space-y-1">
        {book.files.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => setFileId(item.id)} className={`w-full rounded-md px-3 py-2 text-left text-sm ${item.id === file.id ? "bg-ink text-paper" : "hover:bg-brass-soft"}`}>
              <span className="block">{item.customer}</span>
              <span className="block text-xs opacity-70">{item.stage} · {item.lenderState}</span>
            </button>
          </li>
        ))}
      </ul>
      <article className="rounded-xl border border-line bg-surface p-4">
        <h2 className="font-display text-2xl">{file.customer}</h2>
        <p className="text-sm text-muted">{file.vehicleWanted} · {file.phone} · {file.email}</p>
        <p className="mt-1 text-sm text-muted">Budget {file.budget || "—"} · down {file.downPayment || "—"}</p>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-sm">Lender
            <select
              value={file.lenderId}
              onChange={(e) => patch({ ...file, lenderId: e.target.value }, "Lender selection stored. No referral was sent.")}
              className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2"
            >
              <option value="">Not chosen</option>
              {book.lenders.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Decision a person recorded
            <select
              value={file.lenderState}
              onChange={(e) => {
                const lenderState = e.target.value as LenderState;
                patch({
                  ...file,
                  lenderState,
                  events: [...file.events, financeEvent(file.stage, "Lender state recorded", operator, LENDER_STATES.find((item) => item.id === lenderState)?.label ?? lenderState)],
                }, `Lender state set to ${lenderState}. Not received from an API.`);
              }}
              className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2"
            >
              {LENDER_STATES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
        <label className="mt-3 block text-sm">What the lender actually said
          <textarea
            value={file.lenderNote}
            rows={2}
            onChange={(e) => draft({ ...book, files: book.files.map((item) => (item.id === file.id ? { ...file, lenderNote: e.target.value } : item)) })}
            className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2"
          />
        </label>

        <section className="mt-4 rounded-lg border border-line bg-bg p-3">
          <h3 className="font-display text-xl">Finance Prep</h3>
          <p className="text-xs text-muted">A Maya duty. It only reads notes already on this desk.</p>
          <ul className="mt-2 space-y-1 text-sm">
            {prep.lines.map((line) => <li key={line.text}>{line.text}</li>)}
          </ul>
          {file.stage === "prequal" && file.lenderState !== "declined" && file.lenderState !== "expired" && file.lenderState !== "none" ? (
            <button
              type="button"
              className="mt-3 rounded-full bg-ink px-4 py-2 text-sm text-paper"
              onClick={() => patch({
                ...file,
                stage: "sourcing",
                lenderId: file.lenderId || prep.lenderId,
                auctionId: file.auctionId || prep.auctionId,
                events: [...file.events, financeEvent("sourcing", "Moved to sourcing", operator, lenderName || "Lender not named")],
              }, "File moved to sourcing.")}
            >
              Move to sourcing
            </button>
          ) : null}
        </section>

        {file.stage === "sourcing" || file.stage === "execution" || file.stage === "logged" ? (
          <section className="mt-4">
            <label className="block text-sm">Auction to check
              <select
                value={file.auctionId}
                onChange={(e) => patch({ ...file, auctionId: e.target.value }, "Auction selection stored. No bid was placed.")}
                className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2"
              >
                <option value="">Not chosen</option>
                {book.auctions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="mt-3 block text-sm">Vehicle the customer chose
              <input
                value={file.vehicleChosen}
                onChange={(e) => draft({ ...book, files: book.files.map((item) => (item.id === file.id ? { ...file, vehicleChosen: e.target.value } : item)) })}
                className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2"
              />
            </label>
            {file.stage === "sourcing" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="rounded-full bg-ink px-4 py-2 text-sm text-paper" onClick={() => patch({
                  ...file,
                  stage: "execution",
                  eligibility: "confirmed",
                  events: [...file.events, financeEvent("execution", "Eligibility confirmed by a person", operator, "Confirmed with the lender outside this desk. No API call.")],
                }, "Eligibility marked confirmed by a person.")}>
                  I confirmed eligibility with the lender
                </button>
                <button type="button" className="rounded-full border border-line px-4 py-2 text-sm" onClick={() => patch({
                  ...file,
                  eligibility: "refused",
                  events: [...file.events, financeEvent("sourcing", "Eligibility refused", operator, file.vehicleChosen || "Vehicle not named")],
                }, "Eligibility refused. Nothing was purchased.")}>
                  Lender refused this vehicle
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {file.stage === "execution" || file.stage === "logged" ? (
          <section className="mt-4 rounded-lg border border-line p-3">
            <h3 className="font-display text-xl">Premier Auto Plus</h3>
            <p className="text-sm text-muted">FirstCap Financial and Eproovd are not activated.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rounded-full border border-line px-4 py-2 text-sm" onClick={() => patch({
                ...file,
                events: [...file.events, financeEvent("execution", "Contract noted", operator, "Digital contract is a note, not a signed document stored here.")],
              }, "Contract noted.")}>Note the contract</button>
              <button type="button" className="rounded-full border border-line px-4 py-2 text-sm" onClick={() => patch({
                ...file,
                events: [...file.events, financeEvent("execution", "Delivery noted", operator, "Delivery coordinated. FirstCap and Eproovd were not started.")],
              }, "Delivery noted.")}>Note delivery</button>
              {file.stage === "execution" ? (
                <button type="button" className="rounded-full bg-forest px-4 py-2 text-sm text-paper" onClick={() => patch({
                  ...file,
                  stage: "logged",
                  events: [...file.events, financeEvent("logged", "File logged", operator, "Revenue, intelligence, and workflow validation stay on this desk until tbl_transactions exists.")],
                }, "File logged on the desk.")}>Log this file</button>
              ) : null}
            </div>
          </section>
        ) : null}

        <ol className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
          {[...file.events].reverse().map((event) => (
            <li key={`${event.at}-${event.action}`}>
              <span className="text-muted">{event.stage}</span> · {event.action}
              <span className="block text-muted">{event.detail}</span>
            </li>
          ))}
        </ol>
      </article>
    </div>
  );
}
