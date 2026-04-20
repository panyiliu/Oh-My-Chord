import { NextResponse } from "next/server";
import { openVerifyWindowManual } from "@/lib/server/ugSimulateFetch";

export const runtime = "nodejs";

type Body = {
  url?: unknown;
};

function parseUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  let raw: Body;
  try {
    raw = (await req.json()) as Body;
  } catch (e) {
    return NextResponse.json(
      { status: "error", message: `请求体必须是 JSON。${String(e)}` },
      { status: 400 },
    );
  }
  const url = parseUrl(raw.url);
  if (!url) {
    return NextResponse.json(
      { status: "error", message: "url 无效，必须是 http/https 地址。" },
      { status: 400 },
    );
  }
  try {
    const body = await openVerifyWindowManual(url);
    return NextResponse.json(body);
  } catch (e) {
    return NextResponse.json(
      {
        status: "error",
        message: e instanceof Error ? e.message : "打开验证窗口失败",
      },
      { status: 500 },
    );
  }
}
