import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { composeBrief } from "@/lib/domain/synthesizer";
import { groundednessCheck, allCitedIds, countUnsupportedClaims } from "@/lib/domain/groundedness";
import { CANONICAL_AS_OF, canonicalRecords } from "@/lib/fixtures";

const asOf = CANONICAL_AS_OF;

describe("groundedness properties", () => {
  it("dropping a cited evidence record fails the old brief and regenerates without that claim", () => {
    const records = canonicalRecords();
    const brief = composeBrief({ records, asOf });
    const cited = allCitedIds(brief);
    expect(cited.length).toBeGreaterThan(5);

    for (const id of cited) {
      const dropped = records.filter((r) => r.id !== id);
      const oldCheck = groundednessCheck(brief, dropped);
      expect(oldCheck.ok).toBe(false);
      expect(oldCheck.missingIds).toContain(id);

      const remainingMaterial = dropped.filter((r) => r.kind !== "noise");
      if (remainingMaterial.length === 0) continue;

      const next = composeBrief({ records: dropped, asOf });
      expect(allCitedIds(next)).not.toContain(id);
      expect(groundednessCheck(next, dropped).ok).toBe(true);
      expect(countUnsupportedClaims(next, dropped)).toBe(0);
    }
  });

  it("compose is order-invariant", () => {
    const records = canonicalRecords();
    const a = composeBrief({ records, asOf });
    const b = composeBrief({ records: [...records].reverse(), asOf });
    expect(a.rankedActions.map((x) => x.id)).toEqual(b.rankedActions.map((x) => x.id));
    expect(a.whatChanged.headline).toEqual(b.whatChanged.headline);
    expect(a.unusedNoiseRecordIds).toEqual(b.unusedNoiseRecordIds);
  });

  it("shuffled subsets that still include capacity keep protect_or_board on top when the OR record remains", () => {
    const catalog = canonicalRecords();
    fc.assert(
      fc.property(fc.shuffledSubarray(catalog, { minLength: catalog.length, maxLength: catalog.length }), (shuffled) => {
        const brief = composeBrief({ records: shuffled, asOf });
        expect(brief.rankedActions[0]?.id).toBe("protect_or_board");
        expect(groundednessCheck(brief, shuffled).ok).toBe(true);
      }),
      { numRuns: 15 },
    );
  });
});
