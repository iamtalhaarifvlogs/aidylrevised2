import { createRecord } from "@/lib/crm/data";
import { newFile } from "@/lib/finance";
import { useAidyl } from "@/lib/store";

export type PapKind = "finance" | "trade" | "source" | "nigeria";

export async function filePapRequest(input: {
  kind: PapKind;
  name: string;
  email: string;
  phone: string;
  location: string;
  vehicle: string;
  budget: string;
  downPayment: string;
  credit: string;
  note: string;
}) {
  const name = input.name.trim();
  const email = input.email.trim();
  const phone = input.phone.trim();
  const location = input.location.trim();
  const vehicle = input.vehicle.trim();
  if (!name || !phone || !location || !vehicle) {
    throw new Error("Name, phone, place, and vehicle are required.");
  }
  const item = await createRecord({
    slug: "carshipy",
    table: "tbl_leads",
    agent: "maya",
    values: {
      name,
      email: email || "not given",
      phone,
      location,
      preferredVehicle: vehicle,
      budget: input.budget.trim(),
      downPayment: input.downPayment.trim(),
      creditStatus: input.credit.trim(),
      stage: "Discovery",
      statuses: "new lead, premier auto plus",
      timeline: `${input.kind} — ${input.note.trim() || "No extra note."} Self-reported only. No credit pull and no lender has been contacted.`,
    },
  });
  const leadId = String(item.lead_id ?? "");
  if (input.kind === "finance" || input.kind === "source") {
    const book = useAidyl.getState().finance;
    const file = newFile({
      customer: name,
      phone,
      email,
      vehicleWanted: vehicle,
      budget: input.budget,
      downPayment: input.downPayment,
      adId: "",
      by: "Premier Auto Plus",
    });
    file.events.push({
      at: file.createdAt,
      stage: "prequal",
      action: "Finance First request",
      by: "Premier Auto Plus",
      detail: input.note.slice(0, 280),
    });
    useAidyl.getState().setFinance({ ...book, files: [file, ...book.files] });
  }
  const title =
    input.kind === "finance"
      ? `${name} sent a Finance First request`
      : input.kind === "nigeria"
        ? `${name} asked about a cash car for Nigeria`
        : input.kind === "trade"
          ? `${name} asked about a trade-in`
          : `${name} asked Premier Auto Plus to source a vehicle`;
  useAidyl.getState().pushNotice({
    title,
    body: "Call them before anyone talks about a lender decision or a car you have not sourced. Nothing was sent to a lender.",
    href: "/crm/carshipy/leads",
    kind: "urgent",
  });
  return leadId;
}
