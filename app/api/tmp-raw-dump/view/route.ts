import { NextResponse } from "next/server";
import {
  tmpRawDumpBucketBaseDirAbs,
  tmpRawDumpViewRaw,
} from "@/lib/server/tmpRawDump";
import { noStoreJsonInit } from "@/lib/server/scoreApiShared";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const urlHash = u.searchParams.get("urlHash");
    if (!urlHash) {
      return NextResponse.json(
        { status: "error", message: "urlHash required" },
        noStoreJsonInit(400),
      );
    }

    let raw: string;
    try {
      raw = await tmpRawDumpViewRaw(urlHash, {
        baseDirAbs: tmpRawDumpBucketBaseDirAbs("api"),
      });
    } catch (e) {
      if (e instanceof Error && e.message === "not_found") {
        raw = await tmpRawDumpViewRaw(urlHash, {
          baseDirAbs: tmpRawDumpBucketBaseDirAbs("simulate"),
        });
      } else {
        throw e;
      }
    }
    return NextResponse.json({ status: "success", raw }, noStoreJsonInit(200));
  } catch (e) {
    const msg = e instanceof Error && e.message === "not_found" ? "not_found" : "view failed";
    return NextResponse.json(
      { status: "error", message: msg },
      noStoreJsonInit(msg === "not_found" ? 404 : 400),
    );
  }
}

