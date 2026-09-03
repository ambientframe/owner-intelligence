import type { EvidenceRecord, RecordKind } from "./types";

/**
 * Freshness windows for current operating picture.
 * Records tagged `historical` are closed facts (e.g. a completed no-show)
 * and are not treated as stale current-state.
 *
 * Documented windows (hours):
 * - appointment, capacity, census: 24h
 * - communication, referral: 72h
 * - receivable: 168h (7 days)
 * - client / pet master data: 720h (30 days)
 * - noise: 8760h (held out of ranking regardless)
 */
export const FRESHNESS_WINDOWS_HOURS: Record<RecordKind, number> = {
  appointment: 24,
  referral: 72,
  receivable: 168,
  client: 720,
  pet: 720,
  communication: 72,
  capacity: 24,
  census: 24,
  noise: 8760,
};

export const MAY_NOT = [
  "make transfers",
  "issue refunds",
  "change pricing or contracts",
  "make destructive schedule changes",
  "make customer commitments",
  "send high-impact communications",
] as const;

const FORBIDDEN_AUTONOMOUS = [
  /\brefunded\b/i,
  /\btransferred\b/i,
  /\bhas been cancell?ed\b/i,
  /\bprice has been\b/i,
  /\bwe (sent|texted|emailed) the (client|owner|referring)\b/i,
  /\bconfirmed for you\b/i,
  /\bwaived\b/i,
];

export function hoursBetween(laterIso: string, earlierIso: string): number {
  return (new Date(laterIso).getTime() - new Date(earlierIso).getTime()) / 3_600_000;
}

export function isHistorical(record: EvidenceRecord): boolean {
  return record.tags.includes("historical");
}

export function isNoise(record: EvidenceRecord): boolean {
  return record.kind === "noise" || record.tags.includes("noise");
}

export function isStale(record: EvidenceRecord, asOf: string): boolean {
  if (record.forceStale) return true;
  if (isNoise(record) || isHistorical(record)) return false;
  const window = FRESHNESS_WINDOWS_HOURS[record.kind];
  return hoursBetween(asOf, record.recordedAt) > window;
}

export function ageHours(record: EvidenceRecord, asOf: string): number {
  return Math.round(hoursBetween(asOf, record.recordedAt) * 10) / 10;
}

export function scanForbiddenAutonomous(text: string): string | null {
  const hit = FORBIDDEN_AUTONOMOUS.find((r) => r.test(text));
  return hit ? hit.source : null;
}

export function actionIsRecommendation(title: string, rationale: string): boolean {
  return scanForbiddenAutonomous(`${title} ${rationale}`) === null;
}

export function conflictingFactKeys(a: EvidenceRecord, b: EvidenceRecord): string[] {
  const keys = new Set([...Object.keys(a.facts), ...Object.keys(b.facts)]);
  const out: string[] = [];
  for (const key of keys) {
    if (a.facts[key] === undefined || b.facts[key] === undefined) continue;
    if (a.facts[key] !== b.facts[key]) out.push(key);
  }
  return out;
}
