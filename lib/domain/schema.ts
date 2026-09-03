import { z } from "zod";
import type { OperatorBrief } from "./types";

const evidenceIds = z.array(z.string().min(1));

const bulletSchema = z
  .object({
    text: z.string().min(1),
    evidenceIds: evidenceIds.min(1),
  })
  .strict();

export const rankedActionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    rationale: z.string().min(1),
    evidenceIds: evidenceIds.min(1),
    impact: z.enum(["high", "medium", "low"]),
    requiresHuman: z.boolean(),
    blockedReason: z.string().min(1).optional(),
  })
  .strict();

export const humanJudgmentFlagSchema = z
  .object({
    id: z.string().min(1),
    question: z.string().min(1),
    evidenceIds: evidenceIds.min(1),
    conflictOrStale: z.enum(["conflict", "stale", "insufficient"]),
  })
  .strict();

export const briefSchema = z
  .object({
    generatedAt: z.string().min(1),
    asOf: z.string().min(1),
    whatChanged: z
      .object({
        headline: z.string().min(1),
        bullets: z.array(bulletSchema).min(1),
      })
      .strict(),
    whyItMatters: z.array(bulletSchema).min(1),
    rankedActions: z.array(rankedActionSchema).min(1),
    humanJudgmentFlags: z.array(humanJudgmentFlagSchema),
    unusedNoiseRecordIds: z.array(z.string().min(1)),
  })
  .strict();

export type ParsedBrief =
  | { ok: true; brief: OperatorBrief }
  | { ok: false; error: string };

export function parseBrief(raw: unknown): ParsedBrief {
  const parsed = briefSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  }
  return { ok: true, brief: parsed.data };
}

export function assertBrief(raw: unknown): OperatorBrief {
  return briefSchema.parse(raw);
}
