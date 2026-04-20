import { promises as fs } from "node:fs";
import path from "node:path";
import { isSafeEntityId } from "@/lib/server/scoreApiShared";

const SCORES_DIR = path.join(process.cwd(), "data", "scores");
const SCORES_DIR_RESOLVED = path.resolve(SCORES_DIR);

export async function ensureScoresDir(): Promise<void> {
  await fs.mkdir(SCORES_DIR, { recursive: true });
}

export function scoreAbsPath(scoreId: string): string {
  const trimmed = scoreId.trim();
  if (!isSafeEntityId(trimmed)) {
    throw new Error("Invalid score id");
  }
  const abs = path.resolve(SCORES_DIR, `${trimmed}.json`);
  const rel = path.relative(SCORES_DIR_RESOLVED, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Score path escapes base directory");
  }
  return abs;
}

export async function writeScoreFile(scoreId: string, content: unknown): Promise<string> {
  await ensureScoresDir();
  const abs = scoreAbsPath(scoreId);
  await fs.writeFile(abs, JSON.stringify(content, null, 2), "utf-8");
  return path.relative(process.cwd(), abs).replaceAll("\\", "/");
}

export async function copyScoreFile(sourceScoreId: string, targetScoreId: string): Promise<string> {
  await ensureScoresDir();
  const src = scoreAbsPath(sourceScoreId);
  const dst = scoreAbsPath(targetScoreId);
  await fs.copyFile(src, dst);
  return path.relative(process.cwd(), dst).replaceAll("\\", "/");
}

export async function deleteScoreFile(scoreId: string): Promise<void> {
  const abs = scoreAbsPath(scoreId);
  await fs.unlink(abs).catch(() => {});
}
