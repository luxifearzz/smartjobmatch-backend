/*
  Warnings:

  - The `graduationMonth` column on the `Education` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `startMonth` column on the `Education` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "Month" AS ENUM ('JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER');

-- AlterTable
ALTER TABLE "Education" DROP COLUMN "graduationMonth",
ADD COLUMN     "graduationMonth" "Month",
DROP COLUMN "startMonth",
ADD COLUMN     "startMonth" "Month";
