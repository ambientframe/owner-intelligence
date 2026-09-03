import { NextResponse } from "next/server";
import { z } from "zod";
import {
  acknowledgeFlag,
  emptyStore,
  injectRecordConflict,
  loadStore,
  markRecordStale,
  regenerate,
  saveStore,
  seedStore,
  snapshotFrom,
} from "@/lib/domain/store";

export const dynamic = "force-dynamic";

const commandSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("reset") }),
  z.object({ op: z.literal("seed") }),
  z.object({ op: z.literal("regenerate") }),
  z.object({ op: z.literal("markStale"), recordId: z.string().min(1) }),
  z.object({ op: z.literal("injectConflict"), recordId: z.string().min(1) }),
  z.object({ op: z.literal("acknowledge"), flagId: z.string().min(1), note: z.string().min(1) }),
]);

export async function POST(req: Request) {
  const body = commandSchema.parse(await req.json());

  if (body.op === "reset") {
    const store = emptyStore();
    saveStore(store);
    return NextResponse.json(snapshotFrom(store));
  }

  if (body.op === "seed") {
    const store = await seedStore();
    saveStore(store);
    return NextResponse.json(snapshotFrom(store));
  }

  const current = loadStore();

  if (body.op === "regenerate") {
    const store = await regenerate(current);
    saveStore(store);
    return NextResponse.json(snapshotFrom(store));
  }

  if (body.op === "markStale") {
    if (!current.records.some((r) => r.id === body.recordId)) {
      return NextResponse.json({ error: "unknown_record" }, { status: 404 });
    }
    const store = await markRecordStale(current, body.recordId);
    saveStore(store);
    return NextResponse.json(snapshotFrom(store));
  }

  if (body.op === "injectConflict") {
    try {
      const store = await injectRecordConflict(current, body.recordId);
      saveStore(store);
      return NextResponse.json(snapshotFrom(store));
    } catch {
      return NextResponse.json({ error: "unknown_record" }, { status: 404 });
    }
  }

  if (body.op === "acknowledge") {
    const store = acknowledgeFlag(current, body.flagId, body.note);
    saveStore(store);
    return NextResponse.json(snapshotFrom(store));
  }

  return NextResponse.json({ error: "unhandled" }, { status: 400 });
}
