import type { EvidenceRecord } from "./domain/types";

/** Canonical operating picture: Wednesday morning, 11 March 2026. */
export const CANONICAL_AS_OF = "2026-03-11T13:00:00.000Z";

export const NOISE_IDS = ["noise_newsletter_march", "noise_vendor_analyzer"] as const;

export function canonicalRecords(): EvidenceRecord[] {
  return [
    {
      id: "cap_or_wed",
      kind: "capacity",
      recordedAt: "2026-03-11T12:15:00.000Z",
      title: "Wednesday OR board",
      summary: "Surgical board for 11 March: 8 procedures, 3 surgical techs, 1 surgeon.",
      entityKey: "board:2026-03-11",
      facts: {
        boardDate: "2026-03-11",
        procedureCount: 8,
        techCount: 3,
        surgeonCount: 1,
        overload: true,
      },
      tags: ["or", "today"],
    },
    {
      id: "cap_echo_pm",
      kind: "capacity",
      recordedAt: "2026-03-11T12:16:00.000Z",
      title: "Wednesday afternoon echo block",
      summary: "4 cardiology echo slots stacked 13:00–17:00 with 1 ultrasound tech.",
      entityKey: "echo:2026-03-11",
      facts: {
        echoSlotCount: 4,
        ultrasoundTechCount: 1,
        overload: true,
        blockStart: "13:00",
        blockEnd: "17:00",
      },
      tags: ["cardiology", "today"],
    },
    {
      id: "appt_tp_mass",
      kind: "appointment",
      recordedAt: "2026-03-11T12:10:00.000Z",
      title: "Daisy — mass removal",
      summary: "90-minute dermal mass removal, 08:00, Dr. Park.",
      facts: { petName: "Daisy", procedure: "mass removal", durationMin: 90, start: "08:00", status: "scheduled" },
      tags: ["or", "today"],
    },
    {
      id: "appt_tp_gdv",
      kind: "appointment",
      recordedAt: "2026-03-11T06:40:00.000Z",
      title: "Otto — GDV add-on",
      summary: "Overnight GDV decompression/surgery added onto Wednesday's board.",
      facts: { petName: "Otto", procedure: "GDV", durationMin: 120, start: "09:30", status: "scheduled", addOn: true },
      tags: ["or", "emergency", "today"],
    },
    {
      id: "appt_tp_acl",
      kind: "appointment",
      recordedAt: "2026-03-11T12:10:00.000Z",
      title: "Miso — TPLO",
      summary: "TPLO 11:00, already confirmed with the client.",
      facts: { petName: "Miso", procedure: "TPLO", durationMin: 150, start: "11:00", status: "scheduled" },
      tags: ["or", "today"],
    },
    {
      id: "census_icu_current",
      kind: "census",
      recordedAt: "2026-03-11T12:00:00.000Z",
      title: "ICU census (this morning)",
      summary: "5 ICU patients with 2 ICU techs assigned.",
      entityKey: "census:icu",
      facts: { icuCount: 5, icuTechCount: 2, understaffed: true },
      tags: ["icu", "today"],
    },
    {
      id: "census_ward_snapshot",
      kind: "census",
      recordedAt: "2026-03-08T14:00:00.000Z",
      title: "Ward census snapshot",
      summary: "Hospitalized ward count last exported on 8 March.",
      entityKey: "census:ward",
      facts: { hospitalizedCount: 2, exportDate: "2026-03-08", censusWindowHours: 24 },
      tags: ["ward"],
    },
    {
      id: "comm_float_jordan",
      kind: "communication",
      recordedAt: "2026-03-11T11:50:00.000Z",
      title: "Jordan Ellis — float availability",
      summary: "Surgical float tech texted that they can come in at 10:00 if needed.",
      facts: { staffName: "Jordan Ellis", offerStart: "10:00", role: "surgical float" },
      tags: ["staffing"],
    },
    {
      id: "ref_cardio_oslo",
      kind: "referral",
      recordedAt: "2026-03-10T19:10:00.000Z",
      title: "Harborview GP — Oslo echo (no-show)",
      summary: "Cardiology echo referral, estimate $1,840, did not arrive yesterday.",
      entityKey: "referring:harborview",
      facts: {
        referringClinic: "Harborview Animal Clinic",
        petName: "Oslo",
        estimateDisplay: "$1,840",
        status: "no_show",
      },
      tags: ["cardiology", "historical"],
    },
    {
      id: "appt_echo_oslo_missed",
      kind: "appointment",
      recordedAt: "2026-03-10T18:00:00.000Z",
      title: "Oslo echo — no-show",
      summary: "Cardiology echo on 10 March marked no-show.",
      facts: { petName: "Oslo", status: "no_show", appointmentDate: "2026-03-10" },
      tags: ["cardiology", "historical"],
    },
    {
      id: "comm_oslo_reminder",
      kind: "communication",
      recordedAt: "2026-03-09T16:00:00.000Z",
      title: "Oslo reminder SMS",
      summary: "Reminder sent 9 March; no confirmation reply.",
      facts: { petName: "Oslo", channel: "sms", confirmed: false },
      tags: ["historical"],
    },
    {
      id: "ref_cardio_maple",
      kind: "referral",
      recordedAt: "2026-03-04T18:30:00.000Z",
      title: "Harborview GP — Maple Holter (no-show)",
      summary: "Holter placement no-show last week from the same referring GP.",
      entityKey: "referring:harborview",
      facts: {
        referringClinic: "Harborview Animal Clinic",
        petName: "Maple",
        status: "no_show",
      },
      tags: ["cardiology", "historical"],
    },
    {
      id: "appt_holter_maple_missed",
      kind: "appointment",
      recordedAt: "2026-03-04T18:00:00.000Z",
      title: "Maple Holter — no-show",
      summary: "Holter appointment on 4 March marked no-show.",
      facts: { petName: "Maple", status: "no_show", appointmentDate: "2026-03-04" },
      tags: ["cardiology", "historical"],
    },
    {
      id: "ref_cardio_bramble",
      kind: "referral",
      recordedAt: "2026-03-11T12:20:00.000Z",
      title: "Harborview GP — Bramble echo (tomorrow)",
      summary: "Frenchie echo booked for 12 March from Harborview Animal Clinic.",
      entityKey: "referring:harborview",
      facts: {
        referringClinic: "Harborview Animal Clinic",
        petName: "Bramble",
        appointmentDate: "2026-03-12",
        status: "scheduled",
        atRisk: true,
      },
      tags: ["cardiology", "pipeline"],
    },
    {
      id: "client_harborview_gp",
      kind: "client",
      recordedAt: "2026-03-11T12:20:00.000Z",
      title: "Harborview Animal Clinic (referring)",
      summary: "Referring GP with 2 specialty no-shows in 14 days and another echo tomorrow.",
      entityKey: "referring:harborview",
      facts: {
        referringClinic: "Harborview Animal Clinic",
        noShowCount: 2,
        noShowWindowDays: 14,
      },
      tags: ["referring"],
    },
    {
      id: "comm_harborview_voicemail",
      kind: "communication",
      recordedAt: "2026-03-11T12:05:00.000Z",
      title: "Harborview voicemail about Oslo",
      summary: "Referring veterinarian asked whether Oslo can be rescheduled; no client message sent.",
      facts: { referringClinic: "Harborview Animal Clinic", petName: "Oslo", channel: "voicemail" },
      tags: ["referring"],
    },
    {
      id: "pet_oslo",
      kind: "pet",
      recordedAt: "2026-02-20T15:00:00.000Z",
      title: "Oslo (golden retriever)",
      summary: "Cardiology referral patient.",
      facts: { petName: "Oslo", species: "canine", breed: "golden retriever" },
      tags: ["historical"],
    },
    {
      id: "pet_bramble",
      kind: "pet",
      recordedAt: "2026-03-10T15:00:00.000Z",
      title: "Bramble (French bulldog)",
      summary: "Echo scheduled tomorrow.",
      facts: { petName: "Bramble", species: "canine", breed: "French bulldog" },
      tags: [],
    },
    {
      id: "ar_chen_luna",
      kind: "receivable",
      recordedAt: "2026-03-11T12:30:00.000Z",
      title: "Chen / Luna — open AR",
      summary: "Practice-management balance $4,280 aged 38 days (chemo).",
      entityKey: "client:chen:balance",
      facts: {
        clientName: "Chen",
        petName: "Luna",
        balanceDisplay: "$4,280",
        agedDays: 38,
        status: "open",
      },
      tags: ["ar"],
    },
    {
      id: "comm_chen_paid_claim",
      kind: "communication",
      recordedAt: "2026-03-09T17:20:00.000Z",
      title: "Chen email — insurance paid",
      summary: "Client emailed that insurance deposited $4,280 and they believe the balance is $0.",
      entityKey: "client:chen:balance",
      facts: {
        clientName: "Chen",
        petName: "Luna",
        claimedPaidDisplay: "$4,280",
        claimedBalanceDisplay: "$0",
        status: "claimed_paid",
      },
      tags: ["ar"],
    },
    {
      id: "pet_luna",
      kind: "pet",
      recordedAt: "2026-03-04T15:00:00.000Z",
      title: "Luna (feline, oncology)",
      summary: "Chemotherapy patient.",
      facts: { petName: "Luna", species: "feline", service: "chemo" },
      tags: ["historical"],
    },
    {
      id: "client_chen",
      kind: "client",
      recordedAt: "2026-03-11T12:30:00.000Z",
      title: "Chen household",
      summary: "Oncology client with a disputed receivable.",
      facts: { clientName: "Chen", petName: "Luna" },
      tags: ["ar"],
    },
    {
      id: "ar_okonkwo_scout",
      kind: "receivable",
      recordedAt: "2026-03-11T12:30:00.000Z",
      title: "Okonkwo / Scout — insurance pending",
      summary: "TPLO balance $2,190 aged 21 days, insurer not yet adjudicated.",
      entityKey: "client:okonkwo:balance",
      facts: {
        clientName: "Okonkwo",
        petName: "Scout",
        balanceDisplay: "$2,190",
        agedDays: 21,
        insurancePending: true,
      },
      tags: ["ar"],
    },
    {
      id: "ar_patel_nailtrim",
      kind: "receivable",
      recordedAt: "2026-03-10T15:00:00.000Z",
      title: "Patel — nail trim balance",
      summary: "Small wellness balance $85, aged 4 days.",
      entityKey: "client:patel:balance",
      facts: { clientName: "Patel", balanceDisplay: "$85", agedDays: 4 },
      tags: ["ar", "low-value"],
    },
    {
      id: "ar_aging_export_feb",
      kind: "receivable",
      recordedAt: "2026-02-20T15:00:00.000Z",
      title: "AR aging export (February)",
      summary: "Clinic-wide aging export from 20 February; older than the 7-day receivable window.",
      facts: { exportDate: "2026-02-20", clinicWide: true, receivableWindowDays: 7 },
      tags: ["ar", "export"],
    },
    {
      id: "ref_neuro_next_week",
      kind: "referral",
      recordedAt: "2026-03-11T11:00:00.000Z",
      title: "Pine Street GP — neuro consult",
      summary: "New neuro referral booked for next week; not competing with today's board.",
      facts: { referringClinic: "Pine Street Animal Hospital", appointmentDate: "2026-03-18", status: "scheduled" },
      tags: ["pipeline"],
    },
    {
      id: "noise_newsletter_march",
      kind: "noise",
      recordedAt: "2026-03-11T08:00:00.000Z",
      title: "Lakeside Monthly — Dental Month",
      summary: "Marketing newsletter: March is Dental Month, 20% off cleanings.",
      facts: { discountPercent: 20, campaign: "Dental Month" },
      tags: ["noise", "marketing"],
    },
    {
      id: "noise_vendor_analyzer",
      kind: "noise",
      recordedAt: "2026-03-10T19:40:00.000Z",
      title: "Vendor pitch — in-house analyzer",
      summary: "Unsolicited analyzer quote at $18,400, limited offer.",
      facts: { analyzerPriceDisplay: "$18,400", vendor: "Catalyst reseller" },
      tags: ["noise", "vendor"],
    },
  ];
}

export const CAPACITY_RECORD_IDS = [
  "cap_or_wed",
  "cap_echo_pm",
  "appt_tp_mass",
  "appt_tp_gdv",
  "appt_tp_acl",
  "census_icu_current",
  "comm_float_jordan",
] as const;

export function recordsWithoutCapacity(): EvidenceRecord[] {
  const drop = new Set<string>(CAPACITY_RECORD_IDS);
  return canonicalRecords().filter((r) => !drop.has(r.id));
}

export function conflictingClone(record: EvidenceRecord, asOf: string): EvidenceRecord {
  const facts = { ...record.facts };
  if (typeof facts.procedureCount === "number") {
    facts.procedureCount = Math.max(1, Number(facts.procedureCount) - 5);
  } else if (typeof facts.balanceDisplay === "string") {
    facts.balanceDisplay = "$0";
  } else if (typeof facts.icuCount === "number") {
    facts.icuCount = 0;
  } else if (typeof facts.noShowCount === "number") {
    facts.noShowCount = 0;
  } else {
    facts.injectedConflict = true;
  }
  return {
    ...record,
    id: `${record.id}_conflict`,
    recordedAt: asOf,
    title: `${record.title} (conflicting source)`,
    summary: "Injected conflicting source for the same entity.",
    facts,
    tags: [...record.tags.filter((t) => t !== "noise"), "injected-conflict"],
  };
}
