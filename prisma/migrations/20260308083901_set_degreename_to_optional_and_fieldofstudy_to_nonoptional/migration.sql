/*
  Warnings:

  - Made the column `fieldOfStudy` on table `Education` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Education" ALTER COLUMN "fieldOfStudy" SET NOT NULL,
ALTER COLUMN "degreeName" DROP NOT NULL;
