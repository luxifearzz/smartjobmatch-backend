/*
  Warnings:

  - You are about to drop the column `isSearchable` on the `ProfileSkill` table. All the data in the column will be lost.
  - You are about to drop the column `resumeText` on the `ProfileSkill` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ProfileSkill" DROP COLUMN "isSearchable",
DROP COLUMN "resumeText";
