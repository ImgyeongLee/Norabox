-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "background" TEXT,
ADD COLUMN     "customTheme" JSONB;

-- CreateTable
CREATE TABLE "SavedTheme" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "theme" JSONB NOT NULL,
    "background" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedTheme_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SavedTheme_userId_createdAt_idx" ON "SavedTheme"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "SavedTheme" ADD CONSTRAINT "SavedTheme_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
