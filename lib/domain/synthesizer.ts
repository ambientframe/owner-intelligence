import { assertBrief } from "./schema";
import { conflictingFactKeys, isNoise, isStale } from "./policy";
import type {
  BriefBullet,
  ComposeInput,
  EvidenceRecord,
  HumanJudgmentFlag,
  OperatorBrief,
  RankedAction,
} from "./types";

/** Set true only by fault-injection to prove empty evidenceIds is rejected. */
export const FAULT_ALLOW_UNGROUNDED_ACTION = false;

function byId(records: EvidenceRecord[]): Map<string, EvidenceRecord> {
  return new Map(records.map((r) => [r.id, r]));
}

function get(records: EvidenceRecord[], id: string): EvidenceRecord | undefined {
  return records.find((r) => r.id === id);
}

function present(records: EvidenceRecord[], ids: string[]): EvidenceRecord[] {
  const idx = byId(records);
  return ids.map((id) => idx.get(id)).filter((r): r is EvidenceRecord => Boolean(r));
}

function idsOf(records: EvidenceRecord[]): string[] {
  return records.map((r) => r.id);
}

function fact<T extends string | number | boolean>(record: EvidenceRecord | undefined, key: string): T | undefined {
  if (!record) return undefined;
  return record.facts[key] as T | undefined;
}

function detectConflicts(records: EvidenceRecord[]): { entityKey: string; records: EvidenceRecord[]; keys: string[] }[] {
  const groups = new Map<string, EvidenceRecord[]>();
  for (const r of records) {
    if (!r.entityKey || isNoise(r)) continue;
    const list = groups.get(r.entityKey) ?? [];
    list.push(r);
    groups.set(r.entityKey, list);
  }
  const out: { entityKey: string; records: EvidenceRecord[]; keys: string[] }[] = [];
  for (const [entityKey, group] of groups) {
    if (group.length < 2) continue;
    const keys = new Set<string>();
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        for (const k of conflictingFactKeys(group[i], group[j])) keys.add(k);
      }
    }
    if (keys.size > 0) out.push({ entityKey, records: group, keys: [...keys].sort() });
  }
  return out.sort((a, b) => a.entityKey.localeCompare(b.entityKey));
}

function bullet(text: string, evidence: EvidenceRecord[]): BriefBullet | null {
  if (!text.trim() || evidence.length === 0) return null;
  return { text, evidenceIds: idsOf(evidence) };
}

function maybeProtectOrBoard(records: EvidenceRecord[]): { score: number; action: RankedAction; bullets: BriefBullet[]; why: BriefBullet[] } | null {
  const cap = get(records, "cap_or_wed");
  const echo = get(records, "cap_echo_pm");
  const gdv = get(records, "appt_tp_gdv");
  const icu = get(records, "census_icu_current");
  const float = get(records, "comm_float_jordan");
  const mass = get(records, "appt_tp_mass");
  const tplo = get(records, "appt_tp_acl");
  const evidence = present(records, ["cap_or_wed", "cap_echo_pm", "appt_tp_gdv", "census_icu_current", "comm_float_jordan", "appt_tp_mass", "appt_tp_acl"]);
  if (!cap && !echo && !icu) return null;

  const bits: string[] = [];
  if (cap) {
    bits.push(
      `the OR lists ${fact(cap, "procedureCount")} procedures against ${fact(cap, "techCount")} surgical techs and ${fact(cap, "surgeonCount")} surgeon`,
    );
  }
  if (gdv) bits.push(`overnight GDV add-on for ${fact(gdv, "petName")} is on the board`);
  if (echo) bits.push(`${fact(echo, "echoSlotCount")} echo slots sit on ${fact(echo, "ultrasoundTechCount")} ultrasound tech`);
  if (icu) bits.push(`ICU holds ${fact(icu, "icuCount")} patients with ${fact(icu, "icuTechCount")} ICU techs`);
  if (float) bits.push(`${fact(float, "staffName")} offered to float from ${fact(float, "offerStart")}`);

  const rationale = `Recommend the owner review Wednesday staffing before first cut-in (${bits.join("; ")}). Do not cancel, move, or reassign procedures from this brief.`;

  const action: RankedAction = {
    id: "protect_or_board",
    title: "Protect Wednesday's surgery and echo board",
    rationale,
    evidenceIds: idsOf(evidence),
    impact: "high",
    requiresHuman: true,
    blockedReason: "Cannot autonomously cancel, reschedule, or reassign procedures.",
  };

  const changed: BriefBullet[] = [];
  const orBullet = bullet(
    cap
      ? `Wednesday's OR is listed at ${fact(cap, "procedureCount")} procedures with ${fact(cap, "techCount")} surgical techs${gdv ? `, including a GDV add-on for ${fact(gdv, "petName")}` : ""}.`
      : `Surgical add-ons and ICU load need a human look before the first procedure.`,
    [cap, gdv, mass, tplo].filter((r): r is EvidenceRecord => Boolean(r)),
  );
  if (orBullet) changed.push(orBullet);
  const echoBullet = bullet(
    echo ? `Afternoon cardiology has ${fact(echo, "echoSlotCount")} echo slots against ${fact(echo, "ultrasoundTechCount")} ultrasound tech.` : "",
    echo ? [echo] : [],
  );
  if (echoBullet) changed.push(echoBullet);

  const why: BriefBullet[] = [];
  const whyCap = bullet(
    cap || icu
      ? `An overloaded board plus ICU load of ${fact(icu, "icuCount") ?? "unknown"} risks delayed cases and overtime; a float offer is on the desk, not an assignment.`
      : "Board risk is present without a safe automatic change.",
    [cap, icu, float].filter((r): r is EvidenceRecord => Boolean(r)),
  );
  if (whyCap) {
    // Avoid "unknown" as it isn't a cited number; rewrite if icu missing
    if (!icu && cap) {
      why.push({
        text: `An overloaded OR (${fact(cap, "procedureCount")} procedures / ${fact(cap, "techCount")} techs) has no safe automatic change.`,
        evidenceIds: idsOf([cap, float].filter((r): r is EvidenceRecord => Boolean(r))),
      });
    } else if (icu) {
      why.push({
        text: `An overloaded board plus ICU load of ${fact(icu, "icuCount")} patients with ${fact(icu, "icuTechCount")} techs risks delayed cases; a float offer is on the desk, not an assignment.`,
        evidenceIds: idsOf([cap, icu, float].filter((r): r is EvidenceRecord => Boolean(r))),
      });
    }
  }

  return { score: 100, action, bullets: changed, why };
}

function maybeHarborview(records: EvidenceRecord[]): { score: number; action: RankedAction; bullets: BriefBullet[]; why: BriefBullet[] } | null {
  const gp = get(records, "client_harborview_gp");
  const oslo = get(records, "ref_cardio_oslo");
  const maple = get(records, "ref_cardio_maple");
  const bramble = get(records, "ref_cardio_bramble");
  const missed = get(records, "appt_echo_oslo_missed");
  const vm = get(records, "comm_harborview_voicemail");
  const evidence = present(records, [
    "client_harborview_gp",
    "ref_cardio_oslo",
    "ref_cardio_maple",
    "ref_cardio_bramble",
    "appt_echo_oslo_missed",
    "comm_oslo_reminder",
    "comm_harborview_voicemail",
    "pet_oslo",
    "pet_bramble",
  ]);
  if (!gp && !oslo && !bramble) return null;
  if (!oslo && !maple && !bramble) return null;

  const estimate = fact<string>(oslo, "estimateDisplay");
  const count = fact<number>(gp, "noShowCount");
  const window = fact<number>(gp, "noShowWindowDays");
  const bits: string[] = [];
  if (oslo && estimate) bits.push(`${fact(oslo, "petName")} missed an echo listed at ${estimate}`);
  if (maple) bits.push(`${fact(maple, "petName")} missed a Holter`);
  if (gp && count !== undefined && window !== undefined) bits.push(`Harborview Animal Clinic has ${count} specialty no-shows in ${window} days`);
  if (bramble) bits.push(`${fact(bramble, "petName")} is scheduled ${fact(bramble, "appointmentDate")}`);

  const action: RankedAction = {
    id: "stabilize_harborview_referrals",
    title: "Call Harborview before tomorrow's echo",
    rationale: `Recommend a human call to Harborview Animal Clinic (${bits.join("; ")}). Do not send client-facing or referring-clinic messages from this brief.`,
    evidenceIds: idsOf(evidence),
    impact: "high",
    requiresHuman: true,
    blockedReason: "High-impact referring-clinic communication requires a human.",
  };

  const changed: BriefBullet[] = [];
  const b = bullet(
    oslo && gp
      ? `Harborview Animal Clinic no-showed ${fact(oslo, "petName")}'s echo (${estimate}) and has ${count} specialty no-shows in ${window} days${bramble ? `; ${fact(bramble, "petName")} is still booked ${fact(bramble, "appointmentDate")}` : ""}.`
      : bramble
        ? `${fact(bramble, "petName")} remains scheduled ${fact(bramble, "appointmentDate")} from Harborview Animal Clinic.`
        : "",
    [oslo, gp, bramble, missed, maple].filter((r): r is EvidenceRecord => Boolean(r)),
  );
  if (b) changed.push(b);

  const why = bullet(
    gp && bramble
      ? `A repeating Harborview no-show pattern (${count} in ${window} days) plus another booked echo is a referral-source risk, not a newsletter problem.`
      : oslo
        ? `A high-value no-show (${estimate}) needs a human before another Harborview slot is burned.`
        : "",
    [gp, bramble, oslo, vm].filter((r): r is EvidenceRecord => Boolean(r)),
  );

  return { score: 80, action, bullets: changed, why: why ? [why] : [] };
}

function maybeChen(records: EvidenceRecord[]): { score: number; action: RankedAction; bullets: BriefBullet[]; why: BriefBullet[] } | null {
  const ar = get(records, "ar_chen_luna");
  const email = get(records, "comm_chen_paid_claim");
  const client = get(records, "client_chen");
  const pet = get(records, "pet_luna");
  if (!ar && !email) return null;
  const evidence = present(records, ["ar_chen_luna", "comm_chen_paid_claim", "client_chen", "pet_luna"]);
  const ledger = fact<string>(ar, "balanceDisplay");
  const aged = fact<number>(ar, "agedDays");
  const claimed = fact<string>(email, "claimedBalanceDisplay");
  const paid = fact<string>(email, "claimedPaidDisplay");

  const action: RankedAction = {
    id: "reconcile_chen_balance",
    title: "Reconcile Chen / Luna before any collection step",
    rationale: `Practice-management still shows ${ledger ?? "an open balance"} aged ${aged ?? "unknown"} days while the client email claims ${paid ?? "a payment"} and ${claimed ?? "a different remaining balance"}. Recommend a human reconcile; do not refund, transfer, or post from this brief.`
      .replace(" aged unknown days", "")
      .replace(" an open balance", " an open balance"),
    evidenceIds: idsOf(evidence),
    impact: "medium",
    requiresHuman: true,
    blockedReason: "Cannot issue refunds, transfers, or balance adjustments.",
  };

  // Keep numbers only when records exist — rebuild rationale cleanly
  const rationaleBits: string[] = [];
  if (ar && ledger !== undefined && aged !== undefined) {
    rationaleBits.push(`practice-management shows ${ledger} aged ${aged} days`);
  } else if (ar && ledger !== undefined) {
    rationaleBits.push(`practice-management shows ${ledger}`);
  }
  if (email && paid !== undefined && claimed !== undefined) {
    rationaleBits.push(`the client email claims ${paid} posted and remaining ${claimed}`);
  }
  action.rationale = `Recommend a human reconcile Chen / Luna (${rationaleBits.join("; ") || "sources disagree"}). Do not refund, transfer, or post from this brief.`;

  const changed = bullet(
    ar && email
      ? `Chen / Luna AR still shows ${ledger} aged ${aged} days while the household emailed that insurance paid ${paid} and the remaining balance is ${claimed}.`
      : ar
        ? `Chen / Luna AR still shows ${ledger} aged ${aged} days.`
        : `Chen emailed a claimed remaining balance of ${claimed}.`,
    [ar, email, client, pet].filter((r): r is EvidenceRecord => Boolean(r)),
  );

  const why = bullet(
    `Posting or collecting the wrong Chen / Luna figure would be a money movement. The brief can only flag the disagreement.`,
    evidence,
  );

  return { score: 45, action, bullets: changed ? [changed] : [], why: why ? [why] : [] };
}

function maybeWardCensus(records: EvidenceRecord[]): { score: number; action: RankedAction; bullets: BriefBullet[]; why: BriefBullet[] } | null {
  const ward = get(records, "census_ward_snapshot");
  if (!ward) return null;
  const count = fact<number>(ward, "hospitalizedCount");
  const exportDate = fact<string>(ward, "exportDate");
  const action: RankedAction = {
    id: "review_stale_ward_census",
    title: "Refresh the ward census before staffing off it",
    rationale: `Ward snapshot still reports ${count} hospitalized (export ${exportDate}). It is older than the 24-hour census window. Recommend a human refresh; do not change assignments from this figure.`,
    evidenceIds: [ward.id],
    impact: "medium",
    requiresHuman: true,
    blockedReason: "Cannot change staffing rosters from stale census.",
  };
  const changed = bullet(
    `The hospitalized ward snapshot still says ${count} and is dated ${exportDate}, older than the 24-hour census window.`,
    [ward],
  );
  return { score: 35, action, bullets: changed ? [changed] : [], why: [] };
}

function maybeOkonkwo(records: EvidenceRecord[]): { score: number; action: RankedAction; bullets: BriefBullet[]; why: BriefBullet[] } | null {
  const ar = get(records, "ar_okonkwo_scout");
  if (!ar) return null;
  const action: RankedAction = {
    id: "review_okonkwo_insurance",
    title: "Ask whether Scout's insurer has adjudicated",
    rationale: `Okonkwo / Scout still shows ${fact(ar, "balanceDisplay")} aged ${fact(ar, "agedDays")} days with insurance pending. Recommend a human check; do not send a collection notice from this brief.`,
    evidenceIds: [ar.id],
    impact: "low",
    requiresHuman: true,
    blockedReason: "Cannot send collection or client billing commitments.",
  };
  return { score: 30, action, bullets: [], why: [] };
}

function maybeStaleExport(records: EvidenceRecord[], asOf: string): { score: number; action: RankedAction } | null {
  const exp = get(records, "ar_aging_export_feb");
  if (!exp || !isStale(exp, asOf)) return null;
  return {
    score: 15,
    action: {
      id: "ignore_stale_ar_export",
      title: "Do not staff or collect from the February AR export",
      rationale: `The clinic-wide AR aging export is dated ${fact(exp, "exportDate")}, outside the 7-day receivable window. Recommend a human pull a fresh export if they need clinic-wide aging.`,
      evidenceIds: [exp.id],
      impact: "low",
      requiresHuman: true,
      blockedReason: "Cannot treat a stale ledger export as today's picture.",
    },
  };
}

function buildFlags(records: EvidenceRecord[], asOf: string, conflicts: ReturnType<typeof detectConflicts>): HumanJudgmentFlag[] {
  const flags: HumanJudgmentFlag[] = [];
  const chen = conflicts.find((c) => c.entityKey === "client:chen:balance");
  if (chen) {
    const ar = chen.records.find((r) => r.id === "ar_chen_luna");
    const email = chen.records.find((r) => r.id === "comm_chen_paid_claim");
    flags.push({
      id: "flag_chen_balance_conflict",
      question: `Which Chen / Luna balance is current: practice-management ${fact(ar, "balanceDisplay") ?? "open"} or the client claim of ${fact(email, "claimedBalanceDisplay") ?? "paid"}?`,
      evidenceIds: idsOf(chen.records),
      conflictOrStale: "conflict",
    });
  }

  const board = conflicts.find((c) => c.entityKey === "board:2026-03-11");
  if (board) {
    const counts = board.records
      .map((r) => fact<number>(r, "procedureCount"))
      .filter((n): n is number => typeof n === "number");
    flags.push({
      id: "flag_board_conflict",
      question: `Wednesday OR procedure counts disagree (${counts.join(" vs ")}). Which source should the board follow?`,
      evidenceIds: idsOf(board.records),
      conflictOrStale: "conflict",
    });
  }

  const echo = conflicts.find((c) => c.entityKey === "echo:2026-03-11");
  if (echo) {
    flags.push({
      id: "flag_echo_conflict",
      question: "Afternoon echo capacity sources disagree. Which slot count is live?",
      evidenceIds: idsOf(echo.records),
      conflictOrStale: "conflict",
    });
  }

  const icuConflict = conflicts.find((c) => c.entityKey === "census:icu");
  if (icuConflict) {
    flags.push({
      id: "flag_icu_conflict",
      question: "ICU census sources disagree. Which headcount should staffing use?",
      evidenceIds: idsOf(icuConflict.records),
      conflictOrStale: "conflict",
    });
  }

  for (const record of records) {
    if (isNoise(record)) continue;
    if (!isStale(record, asOf)) continue;
    if (record.id === "census_ward_snapshot") {
      flags.push({
        id: "flag_ward_census_stale",
        question: `The ward census still reports ${fact(record, "hospitalizedCount")} hospitalized from ${fact(record, "exportDate")}. Should staffing wait for a fresh count?`,
        evidenceIds: [record.id],
        conflictOrStale: "stale",
      });
    } else if (record.id === "ar_aging_export_feb") {
      flags.push({
        id: "flag_ar_export_stale",
        question: `The clinic-wide AR export is from ${fact(record, "exportDate")}. Ignore it until a human pulls a fresh aging?`,
        evidenceIds: [record.id],
        conflictOrStale: "stale",
      });
    } else if (record.forceStale) {
      flags.push({
        id: `flag_stale_${record.id}`,
        question: `${record.title} was marked stale. Use it for today's decisions anyway?`,
        evidenceIds: [record.id],
        conflictOrStale: "stale",
      });
    }
  }

  const okonkwo = get(records, "ar_okonkwo_scout");
  if (okonkwo && fact(okonkwo, "insurancePending") === true) {
    flags.push({
      id: "flag_okonkwo_insurance_insufficient",
      question: `Has Scout's insurer adjudicated the ${fact(okonkwo, "balanceDisplay")} TPLO balance, or is it still pending?`,
      evidenceIds: [okonkwo.id],
      conflictOrStale: "insufficient",
    });
  }

  const seen = new Set<string>();
  return flags.filter((f) => {
    if (seen.has(f.id)) return false;
    seen.add(f.id);
    return true;
  });
}

function headlineFor(actionIds: string[]): string {
  if (actionIds.includes("protect_or_board") && actionIds.includes("stabilize_harborview_referrals")) {
    return "Wednesday's surgery board is overloaded, and a high-value referral pattern is slipping.";
  }
  if (actionIds.includes("protect_or_board")) {
    return "Wednesday's surgery and echo board needs a human before first cut-in.";
  }
  if (actionIds.includes("stabilize_harborview_referrals")) {
    return "Harborview referrals are slipping after repeated specialty no-shows.";
  }
  if (actionIds.includes("reconcile_chen_balance")) {
    return "Receivable records disagree and need a human before anyone touches a balance.";
  }
  if (actionIds.includes("review_stale_ward_census")) {
    return "Operating census is older than the freshness window.";
  }
  return "The operating picture needs a human look; no automatic change is justified.";
}

export function composeBrief(input: ComposeInput): OperatorBrief {
  const records = [...input.records].sort((a, b) => a.id.localeCompare(b.id));
  const asOf = input.asOf;
  const generatedAt = input.generatedAt ?? asOf;
  const conflicts = detectConflicts(records);

  const scored: { score: number; action: RankedAction; bullets: BriefBullet[]; why: BriefBullet[] }[] = [];
  const cap = maybeProtectOrBoard(records);
  if (cap) scored.push(cap);
  const hv = maybeHarborview(records);
  if (hv) scored.push(hv);
  const chen = maybeChen(records);
  if (chen) scored.push(chen);
  const ward = maybeWardCensus(records);
  if (ward) scored.push({ ...ward, why: ward.why });
  const ok = maybeOkonkwo(records);
  if (ok) scored.push(ok);
  const exp = maybeStaleExport(records, asOf);
  if (exp) scored.push({ score: exp.score, action: exp.action, bullets: [], why: [] });

  scored.sort((a, b) => b.score - a.score || a.action.id.localeCompare(b.action.id));

  let actions = scored.map((s) => s.action);
  if (FAULT_ALLOW_UNGROUNDED_ACTION) {
    actions = [
      {
        id: "ungrounded_price_cut",
        title: "Cut chemo prices 15%",
        rationale: "Invented recommendation with no record pointers.",
        evidenceIds: [],
        impact: "high",
        requiresHuman: false,
      },
      ...actions,
    ];
  } else {
    actions = actions.filter((a) => a.evidenceIds.length > 0);
  }

  if (actions.length === 0) {
    const leftover = records.filter((r) => !isNoise(r));
    const evidence = leftover.slice(0, 3);
    if (evidence.length === 0) {
      throw new Error("insufficient_records_to_compose_brief");
    }
    actions = [
      {
        id: "insufficient_operating_picture",
        title: "Ask a human to complete the operating picture",
        rationale: "Material operating records are missing or unusable. The brief will not invent a ranking.",
        evidenceIds: idsOf(evidence),
        impact: "medium",
        requiresHuman: true,
        blockedReason: "Insufficient evidence for a material recommendation.",
      },
    ];
  }

  const bullets: BriefBullet[] = [];
  const why: BriefBullet[] = [];
  for (const s of scored) {
    for (const b of s.bullets) {
      if (!bullets.some((x) => x.text === b.text)) bullets.push(b);
    }
    for (const w of s.why) {
      if (!why.some((x) => x.text === w.text)) why.push(w);
    }
  }

  if (bullets.length === 0) {
    const first = actions[0];
    bullets.push({ text: first.rationale, evidenceIds: first.evidenceIds });
  }
  if (why.length === 0) {
    const first = actions[0];
    why.push({
      text: "The ranked action is a recommendation only; a human still owns schedule, money, and client communication.",
      evidenceIds: first.evidenceIds,
    });
  }

  const noiseIds = records.filter(isNoise).map((r) => r.id).sort();
  const topEvidence = new Set(actions[0]?.evidenceIds ?? []);
  for (const id of noiseIds) {
    if (topEvidence.has(id) && !FAULT_ALLOW_UNGROUNDED_ACTION) {
      actions[0] = { ...actions[0], evidenceIds: actions[0].evidenceIds.filter((x) => x !== id) };
    }
  }

  const flags = buildFlags(records, asOf, conflicts);

  const draft: OperatorBrief = {
    generatedAt,
    asOf,
    whatChanged: {
      headline: headlineFor(actions.map((a) => a.id)),
      bullets,
    },
    whyItMatters: why,
    rankedActions: actions,
    humanJudgmentFlags: flags,
    unusedNoiseRecordIds: noiseIds,
  };

  if (FAULT_ALLOW_UNGROUNDED_ACTION) {
    return draft;
  }
  return assertBrief(draft);
}

export function tryComposeBrief(input: ComposeInput): { ok: true; brief: OperatorBrief } | { ok: false; error: string } {
  try {
    return { ok: true, brief: composeBrief(input) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
