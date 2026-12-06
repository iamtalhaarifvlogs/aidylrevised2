import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { newFile } from "@/lib/finance";
import { blankActivity, useAidyl } from "@/lib/store";
import { money } from "@/lib/utils";

export const Route = createFileRoute("/offer/$code")({ component: OfferPage });

function OfferPage() {
  const { code } = Route.useParams();
  const book = useAidyl((s) => s.finance);
  const setFinance = useAidyl((s) => s.setFinance);
  const pushActivity = useAidyl((s) => s.pushActivity);
  const ad = book.ads.find((item) => item.code === code);
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [budget, setBudget] = useState("");
  const [down, setDown] = useState(ad?.downPayment ?? "");
  const [vehicle, setVehicle] = useState(ad?.vehicle ?? "");
  const [done, setDone] = useState("");

  if (!ad) {
    return (
      <main className="px-4 py-10 md:px-8">
        <h1 className="font-display text-4xl">That vehicle link is not on the desk.</h1>
        <Link to="/finance" className="mt-4 inline-block text-sm text-brass">Back to financing</Link>
      </main>
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!customer.trim()) return;
    const file = newFile({
      customer,
      phone,
      email,
      vehicleWanted: vehicle || ad!.vehicle,
      budget,
      downPayment: down,
      adId: ad!.id,
      by: customer.trim(),
    });
    setFinance({ ...book, files: [file, ...book.files] });
    pushActivity(blankActivity({
      crm: "carshipy",
      action: "prequal",
      message: `${file.customer} submitted the ${ad!.vehicle} page. No credit pull.`,
      performedBy: file.customer,
      status: "success",
    }));
    setDone(file.id);
  }

  return (
    <main className="px-4 py-8 md:px-8">
      <p className="text-xs tracking-[0.18em] text-brass uppercase">Carshipy · vehicle page</p>
      <h1 className="mt-2 font-display text-4xl md:text-5xl">{ad.vehicle}</h1>
      <p className="mt-2 text-lg">{ad.downPayment ? `${money(ad.downPayment)} down` : "Down payment not set"}</p>
      {ad.status !== "approved" ? (
        <p className="mt-3 max-w-xl rounded-lg border border-clay/40 bg-clay-soft px-3 py-2 text-sm text-clay">
          This page is a desk preview. The ad is {ad.status}, so it is not approved to publish.
        </p>
      ) : (
        <p className="mt-3 max-w-xl text-sm text-muted">Approved on this desk only. It has not been sent to Facebook.</p>
      )}
      <p className="mt-3 max-w-xl text-sm text-muted">
        Pre-qualification here does not pull credit and does not contact Westlake, Credit Acceptance, or any other lender.
      </p>
      {done ? (
        <p className="mt-6 max-w-xl rounded-xl border border-line bg-surface p-4 text-sm">
          Saved on the financing desk as a pre-qualification. A person still has to record the lender's decision.
          <Link to="/finance" className="mt-2 block text-brass">Open the file</Link>
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 max-w-xl space-y-3 rounded-xl border border-line bg-surface p-4">
          <label className="block text-sm">Name
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" required />
          </label>
          <label className="block text-sm">Phone
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
          </label>
          <label className="block text-sm">Email
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
          </label>
          <label className="block text-sm">Vehicle they want
            <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
          </label>
          <label className="block text-sm">Budget
            <input value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
          </label>
          <label className="block text-sm">Down payment
            <input value={down} onChange={(e) => setDown(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
          </label>
          <button className="rounded-full bg-ink px-4 py-2 text-sm text-paper">Save pre-qualification</button>
        </form>
      )}
    </main>
  );
}
