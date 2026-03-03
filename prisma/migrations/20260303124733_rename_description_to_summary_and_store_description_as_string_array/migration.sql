/*
  Warnings:

  - You are about to drop the column `description` on the `Experience` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Experience" DROP COLUMN "description",
ADD COLUMN     "descriptions" TEXT[],
ADD COLUMN     "summary" TEXT;
