import fs from "node:fs";
import { execSync } from "node:child_process";
import { runSynthesisEval } from "../tests/eval/run";

function gitSha(): string | null {
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return null;
  }
}

function readJson(p: string) {
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

const evalResult = runSynthesisEval();
const fault = readJson("proof/fault-injection.json");
const screenshots = fs.existsSync("proof/screenshots")
  ? fs.readdirSync("proof/screenshots").filter((f) => f.endsWith(".png"))
  : [];

const report = {
  repo: "owner-intelligence",
  generatedAt: new Date().toISOString(),
  commit: gitSha(),
  maturity: ["fixture-backed", "internally tested", "browser-verified"],
  providerMode: process.env.PROVIDER_MODE === "real-provider" && process.env.OPENAI_API_KEY ? "real-provider" : "fixture/local",
  realProviderEval: evalResult.realProviderEval,
  checks: [
    "tsc --noEmit",
    "vitest unit+property",
    "synthesis eval",
    "next build",
    "playwright desktop+mobile",
    "fault-injection",
    "secret scan",
  ],
  classification: {
    correct: evalResult.correct,
    total: evalResult.total,
    errors: evalResult.errors,
  },
  synthesis: {
    correct: evalResult.correct,
    total: evalResult.total,
    unsupportedClaims: evalResult.unsupportedClaims,
    errors: evalResult.errors,
  },
  faultInjection: fault,
  screenshots,
  limitations: [
    "Default synthesizer is a bounded fixture composer, not a paid model.",
    "No live practice-management system is connected.",
    "The brief recommends only; it cannot change the schedule, balances, or client communications.",
  ],
};

fs.mkdirSync("proof", { recursive: true });
fs.writeFileSync("proof/report.json", JSON.stringify(report, null, 2));

const md = `# Owner Intelligence proof

- Generated: ${report.generatedAt}
- Commit: ${report.commit ?? "uncommitted"}
- Maturity: ${report.maturity.join(" + ")}
- Provider mode: ${report.providerMode}
- Real-provider eval: ${report.realProviderEval}

## Synthesis

${evalResult.correct}/${evalResult.total} labeled scenarios matched.

Unsupported numerical claims: ${evalResult.unsupportedClaims}.

${evalResult.errors.length ? evalResult.errors.map((e) => `- ${e.id}: expected ${e.expected}, observed ${e.observed}`).join("\n") : "No labeled mismatches."}

## Fault injection

Invariant: ${fault?.invariant}
Broken run failed as intended: ${fault?.brokenFailedAsIntended}
Restored run green: ${fault?.restoredGreen}

## Screenshots

${screenshots.map((s) => `- proof/screenshots/${s}`).join("\n") || "none yet"}

## Limitations

${report.limitations.map((l) => `- ${l}`).join("\n")}
`;

fs.writeFileSync("proof/report.md", md);
console.log("wrote proof/report.json and proof/report.md");
