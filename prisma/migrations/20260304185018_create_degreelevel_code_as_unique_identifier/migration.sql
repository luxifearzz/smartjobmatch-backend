/*
  Warnings:

  - A unique constraint covering the columns `[code]` on the table `DegreeLevel` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "public"."DegreeLevel_name_key";

-- AlterTable
ALTER TABLE "DegreeLevel" ADD COLUMN     "code" TEXT,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "DegreeLevel_code_key" ON "DegreeLevel"("code");
