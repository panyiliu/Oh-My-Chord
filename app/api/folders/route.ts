import { NextResponse } from "next/server";
import { newId } from "@/lib/id";
import { prisma } from "@/lib/server/prisma";
import {
  errorBody,
  isNonEmptyTrimmedString,
  isSafeEntityId,
  noStoreJsonInit,
  serverErrorBody,
} from "@/lib/server/scoreApiShared";

export const runtime = "nodejs";

const MAX_FOLDER_NAME_LENGTH = 120;

export async function POST(req: Request) {
  let body: { id?: string; name?: string };
  try {
    body = (await req.json()) as { id?: string; name?: string };
  } catch {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid JSON"),
      noStoreJsonInit(400),
    );
  }
  if (body.id?.trim() && !isSafeEntityId(body.id)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid folder id"),
      noStoreJsonInit(400),
    );
  }
  if (!isNonEmptyTrimmedString(body.name, MAX_FOLDER_NAME_LENGTH)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Folder name is required"),
      noStoreJsonInit(400),
    );
  }
  const name = body.name.trim();
  try {
    const folder = await prisma.folderRecord.create({
      data: { id: body.id?.trim() || newId(), name },
    });
    return NextResponse.json(
      { ok: true, folder: { id: folder.id, name: folder.name } },
      noStoreJsonInit(200),
    );
  } catch (e) {
    return NextResponse.json(
      serverErrorBody("DB_TX_FAILED", "Create folder failed", e),
      noStoreJsonInit(500),
    );
  }
}
