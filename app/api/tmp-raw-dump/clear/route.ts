import { NextResponse } from "next/server";
import { tmpRawDumpClear } from "@/lib/server/tmpRawDump";
import { noStoreJsonInit } from "@/lib/server/scoreApiShared";

export const runtime = "nodejs";

export async function POST() {
  try {
    await tmpRawDumpClear();
    return NextResponse.json({ status: "success" }, noStoreJsonInit(200));
  } catch (e) {
    void e;
    return NextResponse.json(
      {
        status: "error",
        message: "clear failed",
      },
      noStoreJsonInit(500),
    );
  }
}

