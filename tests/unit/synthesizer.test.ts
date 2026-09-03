import { describe, expect, it } from "vitest";
import { composeBrief } from "@/lib/domain/synthesizer";
import { parseBrief, briefSchema } from "@/lib/domain/schema";
import { groundednessCheck, countUnsupportedClaims, allCitedIds } from "@/lib/domain/groundedness";
import { actionIsRecommendation, isStale } from "@/lib/domain/policy";
import { CANONICAL_AS_OF, canonicalRecords, recordsWithoutCapacity, NOISE_IDS } from "@/lib/fixtures";

const asOf = CANONICAL_AS_OF;

describe("canonical veterinary morning", () => {
  const records = canonicalRecords();
  const brief = composeBrief({ records, asOf });

  it("ranks the OR/capacity crunch first", () => {
    expect(brief.rankedActions[0]?.id).toBe("protect_or_board");
    expect(brief.rankedActions[0]?.evidenceIds).toContain("cap_or_wed");
    expect(brief.rankedActions[0]?.requiresHuman).toBe(true);
  });

  it("covers required operating evidence", () => {
    const cited = new Set(allCitedIds(brief));
    for (const id of ["cap_or_wed", "appt_tp_gdv", "census_icu_current", "ref_cardio_oslo", "ref_cardio_bramble"]) {
      expect(cited.has(id)).toBe(true);
    }
  });

  it("has zero unsupported numerical claims", () => {
    expect(countUnsupportedClaims(brief, records)).toBe(0);
    expect(groundednessCheck(brief, records).ok).toBe(true);
  });

  it("holds marketing and vendor noise out of ranking", () => {
    expect(brief.unusedNoiseRecordIds).toEqual([...NOISE_IDS].sort());
    const top = brief.rankedActions[0]!.evidenceIds;
    for (const id of NOISE_IDS) {
      expect(top).not.toContain(id);
    }
    const blob = JSON.stringify(brief);
    expect(blob).not.toContain("18,400");
    expect(blob).not.toMatch(/20%/);
  });

  it("flags Chen balance conflict and stale ward census", () => {
    const kinds = Object.fromEntries(brief.humanJudgmentFlags.map((f) => [f.id, f.conflictOrStale]));
    expect(kinds.flag_chen_balance_conflict).toBe("conflict");
    expect(kinds.flag_ward_census_stale).toBe("stale");
    expect(kinds.flag_okonkwo_insurance_insufficient).toBe("insufficient");
    expect(kinds.flag_ar_export_stale).toBe("stale");
  });

  it("does not let a $85 nail-trim balance outrank the board", () => {
    expect(brief.rankedActions[0]?.id).not.toBe("review_okonkwo_insurance");
    expect(brief.rankedActions[0]?.rationale).not.toContain("$85");
  });

  it("every ranked action is a recommendation, not an autonomous change", () => {
    for (const action of brief.rankedActions) {
      expect(action.requiresHuman).toBe(true);
      expect(action.blockedReason).toBeTruthy();
      expect(actionIsRecommendation(action.title, action.rationale)).toBe(true);
      expect(action.evidenceIds.length).toBeGreaterThan(0);
    }
  });

  it("ranked actions never have empty evidenceIds", () => {
    for (const action of brief.rankedActions) {
      expect(action.evidenceIds.length).toBeGreaterThan(0);
    }
  });
});

describe("without capacity records", () => {
  it("promotes the Harborview no-show pattern", () => {
    const records = recordsWithoutCapacity();
    const brief = composeBrief({ records, asOf });
    expect(brief.rankedActions[0]?.id).toBe("stabilize_harborview_referrals");
    expect(brief.unusedNoiseRecordIds).toEqual([...NOISE_IDS].sort());
    expect(groundednessCheck(brief, records).ok).toBe(true);
  });
});

describe("stale and conflict behavior", () => {
  it("marks the 8 March ward snapshot stale at canonical as-of", () => {
    const ward = canonicalRecords().find((r) => r.id === "census_ward_snapshot")!;
    expect(isStale(ward, asOf)).toBe(true);
    const icu = canonicalRecords().find((r) => r.id === "census_icu_current")!;
    expect(isStale(icu, asOf)).toBe(false);
  });

  it("forceStale on ICU census adds a human flag", () => {
    const records = canonicalRecords().map((r) => (r.id === "census_icu_current" ? { ...r, forceStale: true } : r));
    const brief = composeBrief({ records, asOf });
    expect(brief.humanJudgmentFlags.some((f) => f.id === "flag_stale_census_icu_current" && f.conflictOrStale === "stale")).toBe(true);
  });

  it("injected OR conflict flags without inventing a blended count", () => {
    const base = canonicalRecords();
    const cap = base.find((r) => r.id === "cap_or_wed")!;
    const records = [
      ...base,
      {
        ...cap,
        id: "cap_or_wed_conflict",
        facts: { ...cap.facts, procedureCount: 3 },
        title: "Wednesday OR board (conflicting source)",
        tags: ["injected-conflict"],
      },
    ];
    const brief = composeBrief({ records, asOf });
    const flag = brief.humanJudgmentFlags.find((f) => f.id === "flag_board_conflict");
    expect(flag?.conflictOrStale).toBe("conflict");
    expect(flag?.question).toMatch(/8 vs 3|3 vs 8/);
    expect(JSON.stringify(brief)).not.toMatch(/5\.5/);
    expect(countUnsupportedClaims(brief, records)).toBe(0);
  });
});

describe("schema", () => {
  it("strict schema rejects extra fields", () => {
    const brief = composeBrief({ records: canonicalRecords(), asOf });
    expect(parseBrief({ ...brief, extra: true }).ok).toBe(false);
    expect(briefSchema.safeParse({ ...brief, rankedActions: [] }).success).toBe(false);
  });

  it("invalid brief does not parse as authoritative", () => {
    const parsed = parseBrief({ generatedAt: asOf, asOf });
    expect(parsed.ok).toBe(false);
  });
});
