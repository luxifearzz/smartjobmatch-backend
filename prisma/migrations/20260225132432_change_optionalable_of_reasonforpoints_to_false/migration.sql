/*
  Warnings:

  - Made the column `reasonForPoints` on table `AiAnalysisResult` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "AiAnalysisResult" ALTER COLUMN "reasonForPoints" SET NOT NULL;
