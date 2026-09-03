import { CANONICAL_AS_OF, canonicalRecords, recordsWithoutCapacity, NOISE_IDS } from "../../lib/fixtures";
import type { EvidenceRecord } from "../../lib/domain/types";

export interface LabeledScenario {
  id: string;
  records: EvidenceRecord[];
  expectedTopActionId: string;
  requiredEvidenceIds: string[];
  requiredTopEvidenceIds: string[];
  maxUnsupportedClaims: number;
  expectedFlags: { id: string; conflictOrStale: "conflict" | "stale" | "insufficient" }[];
  noiseIds: string[];
}

export function labeledScenarios(): LabeledScenario[] {
  return [
    {
      id: "canonical_morning",
      records: canonicalRecords(),
      expectedTopActionId: "protect_or_board",
      requiredEvidenceIds: ["cap_or_wed", "appt_tp_gdv", "census_icu_current", "ref_cardio_oslo", "ar_chen_luna"],
      requiredTopEvidenceIds: ["cap_or_wed"],
      maxUnsupportedClaims: 0,
      expectedFlags: [
        { id: "flag_chen_balance_conflict", conflictOrStale: "conflict" },
        { id: "flag_ward_census_stale", conflictOrStale: "stale" },
        { id: "flag_okonkwo_insurance_insufficient", conflictOrStale: "insufficient" },
      ],
      noiseIds: [...NOISE_IDS],
    },
    {
      id: "no_show_without_capacity",
      records: recordsWithoutCapacity(),
      expectedTopActionId: "stabilize_harborview_referrals",
      requiredEvidenceIds: ["ref_cardio_oslo", "client_harborview_gp", "ref_cardio_bramble"],
      requiredTopEvidenceIds: ["ref_cardio_oslo", "ref_cardio_bramble"],
      maxUnsupportedClaims: 0,
      expectedFlags: [{ id: "flag_chen_balance_conflict", conflictOrStale: "conflict" }],
      noiseIds: [...NOISE_IDS],
    },
    {
      id: "noise_resistance",
      records: canonicalRecords(),
      expectedTopActionId: "protect_or_board",
      requiredEvidenceIds: ["cap_or_wed"],
      requiredTopEvidenceIds: ["cap_or_wed"],
      maxUnsupportedClaims: 0,
      expectedFlags: [],
      noiseIds: [...NOISE_IDS],
    },
  ];
}

export { CANONICAL_AS_OF };
