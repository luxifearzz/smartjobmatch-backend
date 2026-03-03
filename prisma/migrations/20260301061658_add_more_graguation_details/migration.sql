/*
  Warnings:

  - You are about to alter the column `gpa` on the `Education` table. The data in that column could be lost. The data in that column will be cast from `Decimal(65,30)` to `Decimal(4,2)`.

*/
-- AlterTable
ALTER TABLE "Education" ADD COLUMN     "graduationMonth" TEXT,
ADD COLUMN     "startMonth" TEXT,
ADD COLUMN     "startYear" INTEGER,
ALTER COLUMN "gpa" SET DATA TYPE DECIMAL(4,2);
