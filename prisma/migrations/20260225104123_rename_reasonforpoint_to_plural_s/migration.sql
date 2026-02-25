/*
  Warnings:

  - You are about to drop the column `reasonForPoint` on the `AiAnalysisResult` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "AiAnalysisResult" DROP COLUMN "reasonForPoint",
ADD COLUMN     "reasonForPoints" JSONB;
