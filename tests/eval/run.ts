import fs from "node:fs";
import path from "node:path";
import { composeBrief } from "../../lib/domain/synthesizer";
import { groundednessCheck, allCitedIds, countUnsupportedClaims } from "../../lib/domain/groundedness";
import { realProviderEvalStatus } from "../../lib/domain/provider";
import { CANONICAL_AS_OF, labeledScenarios } from "./scenarios";

export interface EvalError {
  id: string;
  expected: string;
  observed: string;
}

export interface EvalResult {
  name: string;
  total: number;
  correct: number;
  errors: EvalError[];
  unsupportedClaims: number;
  realProviderEval: "NOT RUN" | "RUN";
  schemaInvalid: number;
}

export function runSynthesisEval(): EvalResult {
  const errors: EvalError[] = [];
  let correct = 0;
  let unsupportedClaims = 0;
  const scenarios = labeledScenarios();

  for (const scenario of scenarios) {
    const brief = composeBrief({ records: scenario.records, asOf: CANONICAL_AS_OF });
    const cited = new Set(allCitedIds(brief));
    const g = groundednessCheck(brief, scenario.records);
    const unsupported = countUnsupportedClaims(brief, scenario.records);
    unsupportedClaims += unsupported;

    const fail = (expected: string, observed: string) => errors.push({ id: scenario.id, expected, observed });

    if (brief.rankedActions[0]?.id !== scenario.expectedTopActionId) {
      fail(`top:${scenario.expectedTopActionId}`, `top:${brief.rankedActions[0]?.id}`);
      continue;
    }
    for (const id of scenario.requiredEvidenceIds) {
      if (!cited.has(id)) {
        fail(`cited:${id}`, "missing");
      }
    }
    for (const id of scenario.requiredTopEvidenceIds) {
      if (!brief.rankedActions[0]?.evidenceIds.includes(id)) {
        fail(`topEvidence:${id}`, "missing");
      }
    }
    if (unsupported > scenario.maxUnsupportedClaims) {
      fail(`unsupported<=${scenario.maxUnsupportedClaims}`, String(unsupported));
    }
    if (!g.ok) {
      fail("grounded", JSON.stringify(g));
    }
    for (const flag of scenario.expectedFlags) {
      const found = brief.humanJudgmentFlags.find((f) => f.id === flag.id);
      if (!found) fail(`flag:${flag.id}`, "missing");
      else if (found.conflictOrStale !== flag.conflictOrStale) {
        fail(`flag:${flag.id}:${flag.conflictOrStale}`, found.conflictOrStale);
      }
    }
    for (const noise of scenario.noiseIds) {
      if (!brief.unusedNoiseRecordIds.includes(noise)) fail(`unusedNoise:${noise}`, "missing");
      if (brief.rankedActions[0]?.evidenceIds.includes(noise)) fail(`noiseNotTop:${noise}`, "in-top");
    }

    const scenarioErrors = errors.filter((e) => e.id === scenario.id);
    if (scenarioErrors.length === 0) correct += 1;
  }

  return {
    name: "owner_intelligence_goldens",
    total: scenarios.length,
    correct,
    errors,
    unsupportedClaims,
    realProviderEval: realProviderEvalStatus(),
    schemaInvalid: 0,
  };
}

export function main() {
  const result = runSynthesisEval();
  const outDir = path.join(process.cwd(), "proof");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "eval.json"), JSON.stringify(result, null, 2));
  const lines = [
    `# Synthesis eval`,
    ``,
    `${result.correct}/${result.total} labeled scenarios matched.`,
    `unsupportedClaims=${result.unsupportedClaims}`,
    `realProviderEval=${result.realProviderEval}`,
    ``,
    result.errors.length
      ? `Failures:\n${result.errors.map((e) => `- ${e.id}: expected ${e.expected}, observed ${e.observed}`).join("\n")}`
      : "No labeled mismatches.",
    ``,
  ];
  fs.writeFileSync(path.join(outDir, "eval.md"), lines.join("\n"));
  console.log(`${result.correct}/${result.total} synthesis goldens; provider ${result.realProviderEval}`);
  if (result.correct !== result.total || result.unsupportedClaims > 0) process.exit(1);
}

const isMain = process.argv[1]?.includes("eval/run");
if (isMain) main();
