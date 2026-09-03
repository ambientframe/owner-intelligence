import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const target = path.join(process.cwd(), "lib/domain/synthesizer.ts");
const original = fs.readFileSync(target, "utf8");
const from = "export const FAULT_ALLOW_UNGROUNDED_ACTION = false;";
const to = "export const FAULT_ALLOW_UNGROUNDED_ACTION = true;";

if (!original.includes(from)) {
  throw new Error("fault injection target not found");
}

fs.writeFileSync(target, original.replace(from, to));

const failing = spawnSync(
  path.join("node_modules", ".bin", "vitest"),
  ["run", "tests/unit/synthesizer.test.ts", "-t", "ranked actions never have empty evidenceIds"],
  { encoding: "utf8" },
);

fs.writeFileSync(target, original);

const restored = spawnSync(
  path.join("node_modules", ".bin", "vitest"),
  ["run", "tests/unit/synthesizer.test.ts", "-t", "ranked actions never have empty evidenceIds"],
  { encoding: "utf8" },
);

const report = {
  invariant: "ranked recommendations never have empty evidenceIds",
  defect: "allowed a recommendation with empty evidenceIds (ungrounded_price_cut)",
  brokenExitCode: failing.status,
  brokenFailedAsIntended: (failing.status ?? 1) !== 0,
  restoredExitCode: restored.status,
  restoredGreen: restored.status === 0,
  brokenStderrTail: (failing.stderr + failing.stdout).slice(-1500),
};

fs.mkdirSync("proof", { recursive: true });
fs.writeFileSync("proof/fault-injection.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

if (!report.brokenFailedAsIntended || !report.restoredGreen) {
  process.exit(1);
}
