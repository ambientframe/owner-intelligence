export const RECORD_KINDS = [
  "appointment",
  "referral",
  "receivable",
  "client",
  "pet",
  "communication",
  "capacity",
  "census",
  "noise",
] as const;

export type RecordKind = (typeof RECORD_KINDS)[number];

export type FactValue = string | number | boolean;

export interface EvidenceRecord {
  id: string;
  kind: RecordKind;
  recordedAt: string;
  title: string;
  summary: string;
  entityKey?: string;
  facts: Record<string, FactValue>;
  tags: string[];
  forceStale?: boolean;
}

export type Impact = "high" | "medium" | "low";
export type ConflictOrStale = "conflict" | "stale" | "insufficient";

export interface BriefBullet {
  text: string;
  evidenceIds: string[];
}

export interface RankedAction {
  id: string;
  title: string;
  rationale: string;
  evidenceIds: string[];
  impact: Impact;
  requiresHuman: boolean;
  blockedReason?: string;
}

export interface HumanJudgmentFlag {
  id: string;
  question: string;
  evidenceIds: string[];
  conflictOrStale: ConflictOrStale;
}

export interface WhatChanged {
  headline: string;
  bullets: BriefBullet[];
}

export interface OperatorBrief {
  generatedAt: string;
  asOf: string;
  whatChanged: WhatChanged;
  whyItMatters: BriefBullet[];
  rankedActions: RankedAction[];
  humanJudgmentFlags: HumanJudgmentFlag[];
  unusedNoiseRecordIds: string[];
}

export interface Acknowledgment {
  flagId: string;
  at: string;
  note: string;
}

export interface EvidenceIndexEntry extends EvidenceRecord {
  stale: boolean;
  ageHours: number;
}

export interface OperatorSnapshot {
  now: string;
  brief: OperatorBrief | null;
  briefError: string | null;
  evidenceIndex: EvidenceIndexEntry[];
  acknowledgments: Acknowledgment[];
  providerMode: "fixture" | "real-provider";
  freshnessWindowsHours: Record<RecordKind, number>;
  policy: {
    recommendsOnly: true;
    mayNot: string[];
  };
}

export interface ComposeInput {
  records: EvidenceRecord[];
  asOf: string;
  generatedAt?: string;
}

export interface GroundednessResult {
  ok: boolean;
  missingIds: string[];
  emptyEvidenceActions: string[];
  unsupportedClaims: string[];
  noiseInTopAction: string[];
  missingNoiseIds: string[];
  extraCitedUnknown: string[];
}

export const AUTONOMOUS_FORBIDDEN = [
  "make transfers",
  "issue refunds",
  "change pricing or contracts",
  "make destructive schedule changes",
  "make customer commitments",
  "send high-impact communications",
] as const;
