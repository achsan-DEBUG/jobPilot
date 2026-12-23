-- CreateTable
CREATE TABLE "CVRender" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "sourceHash" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "pdf" BLOB,
    "byteCount" INTEGER,
    "generatedAt" DATETIME,
    "error" TEXT,
    "owner" TEXT,
    "launcherPid" INTEGER,
    "deadline" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "_CVRenderToCVVersion" (
    "A" TEXT NOT NULL,
    "B" INTEGER NOT NULL,
    CONSTRAINT "_CVRenderToCVVersion_A_fkey" FOREIGN KEY ("A") REFERENCES "CVRender" ("key") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_CVRenderToCVVersion_B_fkey" FOREIGN KEY ("B") REFERENCES "CVVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "_CVRenderToCVVersion_AB_unique" ON "_CVRenderToCVVersion"("A", "B");

-- CreateIndex
CREATE INDEX "_CVRenderToCVVersion_B_index" ON "_CVRenderToCVVersion"("B");
