-- CreateTable
CREATE TABLE "PersistSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "songsJson" TEXT NOT NULL,
    "playlistsJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
