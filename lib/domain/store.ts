import fs from "node:fs";
import path from "node:path";
import { ageHours, isStale, FRESHNESS_WINDOWS_HOURS, MAY_NOT } from "./policy";
import { parseBrief } from "./schema";
import { composeAuthoritative } from "./provider";
import type { Acknowledgment, EvidenceRecord, OperatorBrief, OperatorSnapshot } from "./types";
import { CANONICAL_AS_OF, canonicalRecords, conflictingClone } from "../fixtures";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

export interface PersistedStore {
  now: string;
  records: EvidenceRecord[];
  brief: OperatorBrief | null;
  briefError: string | null;
  acknowledgments: Acknowledgment[];
  providerMode: "fixture" | "real-provider";
}

export function defaultNow(): string {
  return CANONICAL_AS_OF;
}

export function emptyStore(): PersistedStore {
  return {
    now: defaultNow(),
    records: [],
    brief: null,
    briefError: null,
    acknowledgments: [],
    providerMode: "fixture",
  };
}

export function loadStore(): PersistedStore {
  if (!fs.existsSync(STORE_PATH)) return emptyStore();
  return JSON.parse(fs.readFileSync(STORE_PATH, "utf8")) as PersistedStore;
}

export function saveStore(store: PersistedStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
}

export function snapshotFrom(store: PersistedStore): OperatorSnapshot {
  const parsed = store.brief ? parseBrief(store.brief) : { ok: false as const, error: store.briefError ?? "no_brief" };
  const brief = parsed.ok ? parsed.brief : null;
  const briefError = parsed.ok ? null : store.briefError ?? (store.brief ? parsed.error : "no_brief");
  return {
    now: store.now,
    brief,
    briefError: brief ? null : briefError,
    evidenceIndex: store.records.map((r) => ({
      ...r,
      stale: isStale(r, store.now),
      ageHours: ageHours(r, store.now),
    })),
    acknowledgments: store.acknowledgments,
    providerMode: store.providerMode,
    freshnessWindowsHours: FRESHNESS_WINDOWS_HOURS,
    policy: { recommendsOnly: true, mayNot: [...MAY_NOT] },
  };
}

export async function regenerate(store: PersistedStore): Promise<PersistedStore> {
  try {
    const brief = await composeAuthoritative(store.records, store.now);
    return { ...store, brief, briefError: null };
  } catch (e) {
    return { ...store, brief: null, briefError: e instanceof Error ? e.message : String(e) };
  }
}

export async function seedStore(): Promise<PersistedStore> {
  const store: PersistedStore = {
    now: CANONICAL_AS_OF,
    records: canonicalRecords(),
    brief: null,
    briefError: null,
    acknowledgments: [],
    providerMode: process.env.PROVIDER_MODE === "real-provider" && process.env.OPENAI_API_KEY ? "real-provider" : "fixture",
  };
  return regenerate(store);
}

export async function markRecordStale(store: PersistedStore, recordId: string): Promise<PersistedStore> {
  const records = store.records.map((r) => (r.id === recordId ? { ...r, forceStale: true } : r));
  return regenerate({ ...store, records });
}

export async function injectRecordConflict(store: PersistedStore, recordId: string): Promise<PersistedStore> {
  const target = store.records.find((r) => r.id === recordId);
  if (!target) throw new Error("unknown_record");
  const clone = conflictingClone(target, store.now);
  if (store.records.some((r) => r.id === clone.id)) {
    return regenerate(store);
  }
  return regenerate({ ...store, records: [...store.records, clone] });
}

export function acknowledgeFlag(store: PersistedStore, flagId: string, note: string): PersistedStore {
  const ack: Acknowledgment = { flagId, at: store.now, note };
  return { ...store, acknowledgments: [...store.acknowledgments.filter((a) => a.flagId !== flagId), ack] };
}
