import { NextResponse } from "next/server";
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

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params;
  if (!isSafeEntityId(id)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid folder id"),
      noStoreJsonInit(400),
    );
  }
  let body: { name?: string };
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid JSON"),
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
    const folder = await prisma.folderRecord.update({
      where: { id },
      data: { name },
    });
    return NextResponse.json(
      { ok: true, folder: { id: folder.id, name: folder.name } },
      noStoreJsonInit(200),
    );
  } catch (e) {
    return NextResponse.json(
      serverErrorBody("DB_TX_FAILED", "Rename folder failed", e),
      noStoreJsonInit(500),
    );
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  if (!isSafeEntityId(id)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid folder id"),
      noStoreJsonInit(400),
    );
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.scoreRecord.updateMany({
        where: { folderId: id },
        data: { folderId: null },
      });
      await tx.folderRecord.delete({ where: { id } });
    });
    return NextResponse.json({ ok: true }, noStoreJsonInit(200));
  } catch (e) {
    return NextResponse.json(
      serverErrorBody("DB_TX_FAILED", "Delete folder failed", e),
      noStoreJsonInit(500),
    );
  }
}
