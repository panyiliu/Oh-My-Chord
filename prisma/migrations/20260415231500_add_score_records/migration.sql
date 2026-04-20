-- CreateTable
CREATE TABLE "FolderRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ScoreRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "folderId" TEXT,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    "scoreJson" TEXT NOT NULL,
    CONSTRAINT "ScoreRecord_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "FolderRecord" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ScoreRecord_filePath_key" ON "ScoreRecord"("filePath");

-- CreateIndex
CREATE INDEX "ScoreRecord_folderId_idx" ON "ScoreRecord"("folderId");
