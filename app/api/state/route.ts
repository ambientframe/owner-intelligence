import { NextResponse } from "next/server";
import { loadStore, snapshotFrom } from "@/lib/domain/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = loadStore();
  return NextResponse.json(snapshotFrom(store));
}
