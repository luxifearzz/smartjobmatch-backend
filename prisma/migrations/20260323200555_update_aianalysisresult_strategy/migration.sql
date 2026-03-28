/*
  Warnings:

  - You are about to drop the column `reasonForPoints` on the `AiAnalysisResult` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "AiAnalysisResult" DROP COLUMN "reasonForPoints",
ADD COLUMN     "educationAnalysis" JSONB NOT NULL DEFAULT '{"score":80,"reason":""}'::jsonb,
ADD COLUMN     "experienceAnalysis" JSONB NOT NULL DEFAULT '{"score":80,"reason":""}'::jsonb,
ADD COLUMN     "skillsAnalysis" JSONB NOT NULL DEFAULT '{"score":80,"reason":""}'::jsonb,
ALTER COLUMN "aiScore" SET DATA TYPE DOUBLE PRECISION;
