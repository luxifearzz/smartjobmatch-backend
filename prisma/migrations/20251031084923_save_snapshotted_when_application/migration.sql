/*
  Warnings:

  - You are about to drop the column `matchScoreAtApplication` on the `Application` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[aiAnalysisResultId]` on the table `Application` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `aiAnalysisResultId` to the `Application` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "AiAnalysisResult" ADD COLUMN     "resumeTextUsed" TEXT,
ADD COLUMN     "resumeUrlUsed" TEXT,
ADD COLUMN     "snapshottedEducation" JSONB,
ADD COLUMN     "snapshottedExperience" JSONB,
ADD COLUMN     "snapshottedSkills" JSONB;

-- AlterTable
ALTER TABLE "Application" DROP COLUMN "matchScoreAtApplication",
ADD COLUMN     "aiAnalysisResultId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Application_aiAnalysisResultId_key" ON "Application"("aiAnalysisResultId");

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_aiAnalysisResultId_fkey" FOREIGN KEY ("aiAnalysisResultId") REFERENCES "AiAnalysisResult"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
