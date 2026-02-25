/*
  Warnings:

  - Made the column `categoryId` on table `JobPost` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "public"."JobPost" DROP CONSTRAINT "JobPost_categoryId_fkey";

-- AlterTable
ALTER TABLE "JobPost" ALTER COLUMN "categoryId" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "JobPost" ADD CONSTRAINT "JobPost_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
