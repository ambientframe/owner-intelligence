import type { EvidenceRecord, OperatorBrief } from "./types";
import { isNoise } from "./policy";

const YEAR = /^(19|20)\d{2}$/;

export function allCitedIds(brief: OperatorBrief): string[] {
  const ids = new Set<string>();
  for (const b of brief.whatChanged.bullets) b.evidenceIds.forEach((id) => ids.add(id));
  for (const b of brief.whyItMatters) b.evidenceIds.forEach((id) => ids.add(id));
  for (const a of brief.rankedActions) a.evidenceIds.forEach((id) => ids.add(id));
  for (const f of brief.humanJudgmentFlags) f.evidenceIds.forEach((id) => ids.add(id));
  brief.unusedNoiseRecordIds.forEach((id) => ids.add(id));
  return [...ids];
}

export function materialClaims(brief: OperatorBrief): { path: string; text: string; evidenceIds: string[] }[] {
  const claims: { path: string; text: string; evidenceIds: string[] }[] = [];
  brief.whatChanged.bullets.forEach((b, i) => claims.push({ path: `whatChanged.bullets.${i}`, text: b.text, evidenceIds: b.evidenceIds }));
  brief.whyItMatters.forEach((b, i) => claims.push({ path: `whyItMatters.${i}`, text: b.text, evidenceIds: b.evidenceIds }));
  brief.rankedActions.forEach((a, i) =>
    claims.push({ path: `rankedActions.${i}`, text: `${a.title} ${a.rationale}`, evidenceIds: a.evidenceIds }),
  );
  brief.humanJudgmentFlags.forEach((f, i) =>
    claims.push({ path: `humanJudgmentFlags.${i}`, text: f.question, evidenceIds: f.evidenceIds }),
  );
  return claims;
}

export function numericalTokens(text: string): string[] {
  const out: string[] = [];
  for (const m of text.match(/\$[\d,]+(?:\.\d{2})?/g) ?? []) out.push(m);
  for (const m of text.match(/\b\d+%/g) ?? []) out.push(m);
  const stripped = text
    .replace(/\$[\d,]+(?:\.\d{2})?/g, " ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(/\b\d{1,2}:\d{2}\b/g, " ");
  for (const m of stripped.match(/\b\d+\b/g) ?? []) {
    if (YEAR.test(m)) continue;
    out.push(m);
  }
  return out;
}

function haystack(records: EvidenceRecord[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n");
}

function supportsToken(hay: string, token: string): boolean {
  if (hay.includes(token)) return true;
  const compact = token.replace(/[$,]/g, "");
  return compact.length > 0 && hay.includes(compact);
}

export function unsupportedNumericalClaims(brief: OperatorBrief, records: EvidenceRecord[]): string[] {
  const byId = new Map(records.map((r) => [r.id, r]));
  const unsupported: string[] = [];
  for (const claim of materialClaims(brief)) {
    const cited = claim.evidenceIds.map((id) => byId.get(id)).filter((r): r is EvidenceRecord => Boolean(r));
    const hay = haystack(cited);
    for (const token of numericalTokens(claim.text)) {
      if (!supportsToken(hay, token)) {
        unsupported.push(`${claim.path}: unsupported ${token}`);
      }
    }
  }
  return unsupported;
}

export function groundednessCheck(brief: OperatorBrief, records: EvidenceRecord[]): import("./types").GroundednessResult {
  const byId = new Map(records.map((r) => [r.id, r]));
  const missingIds: string[] = [];
  const extraCitedUnknown: string[] = [];
  const emptyEvidenceActions: string[] = [];
  const noiseInStore = records.filter(isNoise).map((r) => r.id);
  const noiseSet = new Set(noiseInStore);

  for (const id of allCitedIds(brief)) {
    if (!byId.has(id)) missingIds.push(id);
  }

  for (const action of brief.rankedActions) {
    if (action.evidenceIds.length === 0) emptyEvidenceActions.push(action.id);
    for (const id of action.evidenceIds) {
      if (!byId.has(id)) extraCitedUnknown.push(id);
    }
  }

  const top = brief.rankedActions[0];
  const noiseInTopAction = (top?.evidenceIds ?? []).filter((id) => noiseSet.has(id));

  const unused = new Set(brief.unusedNoiseRecordIds);
  const missingNoiseIds = noiseInStore.filter((id) => !unused.has(id) && !(top && top.evidenceIds.includes(id)));
  // Noise must be listed as unused. If a noise id is in unusedNoiseRecordIds we're good.
  const noiseNotMarkedUnused = noiseInStore.filter((id) => !unused.has(id));

  const unsupportedClaims = unsupportedNumericalClaims(brief, records);

  const ok =
    missingIds.length === 0 &&
    extraCitedUnknown.length === 0 &&
    emptyEvidenceActions.length === 0 &&
    unsupportedClaims.length === 0 &&
    noiseInTopAction.length === 0 &&
    noiseNotMarkedUnused.length === 0;

  return {
    ok,
    missingIds,
    emptyEvidenceActions,
    unsupportedClaims,
    noiseInTopAction,
    missingNoiseIds: noiseNotMarkedUnused,
    extraCitedUnknown,
  };
}

export function countUnsupportedClaims(brief: OperatorBrief, records: EvidenceRecord[]): number {
  return unsupportedNumericalClaims(brief, records).length;
}
