-- AlterTable
ALTER TABLE "Class" ADD COLUMN     "attendanceWeight" DOUBLE PRECISION NOT NULL DEFAULT 0.1,
ADD COLUMN     "componentWeight" DOUBLE PRECISION NOT NULL DEFAULT 0.2,
ADD COLUMN     "finalWeight" DOUBLE PRECISION NOT NULL DEFAULT 0.4,
ADD COLUMN     "isGradeLocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "midtermWeight" DOUBLE PRECISION NOT NULL DEFAULT 0.3;

-- AlterTable
ALTER TABLE "Grade" ADD COLUMN     "attendanceScore" DOUBLE PRECISION,
ADD COLUMN     "classification" TEXT,
ADD COLUMN     "componentScore" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "PostClick" (
    "id" SERIAL NOT NULL,
    "postId" INTEGER NOT NULL,
    "studentId" TEXT NOT NULL,
    "actionType" TEXT NOT NULL DEFAULT 'VIEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostClick_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PostClick_studentId_createdAt_idx" ON "PostClick"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "PostClick_postId_idx" ON "PostClick"("postId");

-- AddForeignKey
ALTER TABLE "PostClick" ADD CONSTRAINT "PostClick_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostClick" ADD CONSTRAINT "PostClick_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("studentId") ON DELETE CASCADE ON UPDATE CASCADE;
