import { NextResponse } from "next/server";
import { verifyStatusTick, warmupUgHeadless } from "@/lib/server/ugSimulateFetch";

export const runtime = "nodejs";

export async function GET() {
  try {
    await warmupUgHeadless();
    const body = await verifyStatusTick();
    return NextResponse.json(body);
  } catch (e) {
    return NextResponse.json(
      {
        status: "error",
        message: e instanceof Error ? e.message : "verify_status 失败",
      },
      { status: 500 },
    );
  }
}
