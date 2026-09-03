import { composeBrief } from "./synthesizer";
import { parseBrief } from "./schema";
import { groundednessCheck } from "./groundedness";
import type { EvidenceRecord, OperatorBrief } from "./types";

export interface Synthesizer {
  mode: "fixture" | "real-provider";
  compose(records: EvidenceRecord[], asOf: string): Promise<unknown>;
}

export class FixtureSynthesizer implements Synthesizer {
  mode = "fixture" as const;
  async compose(records: EvidenceRecord[], asOf: string): Promise<unknown> {
    return composeBrief({ records, asOf, generatedAt: asOf });
  }
}

export class RealProviderSynthesizer implements Synthesizer {
  mode = "real-provider" as const;
  constructor(private readonly apiKey: string) {}
  async compose(records: EvidenceRecord[], asOf: string): Promise<unknown> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Compose an operator brief for a specialty vet clinic. Return JSON matching keys generatedAt, asOf, whatChanged, whyItMatters, rankedActions, humanJudgmentFlags, unusedNoiseRecordIds. Every material claim must cite record ids from the provided evidence. Do not invent numbers. Do not issue refunds, transfers, schedule changes, or client messages.",
          },
          { role: "user", content: JSON.stringify({ asOf, records }) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`provider_http_${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new Error("provider_empty");
    return JSON.parse(content);
  }
}

export function synthesizerFromEnv(): Synthesizer {
  if (process.env.PROVIDER_MODE === "real-provider" && process.env.OPENAI_API_KEY) {
    return new RealProviderSynthesizer(process.env.OPENAI_API_KEY);
  }
  return new FixtureSynthesizer();
}

export async function composeAuthoritative(records: EvidenceRecord[], asOf: string): Promise<OperatorBrief> {
  const synth = synthesizerFromEnv();
  const raw = await synth.compose(records, asOf);
  const parsed = parseBrief(raw);
  if (!parsed.ok) throw new Error(`invalid_brief:${parsed.error}`);
  const g = groundednessCheck(parsed.brief, records);
  if (!g.ok) throw new Error(`ungrounded_brief:${JSON.stringify(g)}`);
  return parsed.brief;
}

export function realProviderEvalStatus(): "NOT RUN" | "RUN" {
  return process.env.PROVIDER_MODE === "real-provider" && process.env.OPENAI_API_KEY ? "RUN" : "NOT RUN";
}
