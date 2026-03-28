/*
  Warnings:

  - You are about to alter the column `aiScore` on the `AiAnalysisResult` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Integer`.

*/
-- AlterTable
ALTER TABLE "AiAnalysisResult" ALTER COLUMN "aiScore" SET DATA TYPE INTEGER;
