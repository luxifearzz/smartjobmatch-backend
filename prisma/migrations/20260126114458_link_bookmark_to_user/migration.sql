/*
  Warnings:

  - The primary key for the `BookmarkedJob` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `profileId` on the `BookmarkedJob` table. All the data in the column will be lost.
  - Added the required column `userId` to the `BookmarkedJob` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."BookmarkedJob" DROP CONSTRAINT "BookmarkedJob_profileId_fkey";

-- AlterTable
ALTER TABLE "BookmarkedJob" DROP CONSTRAINT "BookmarkedJob_pkey",
DROP COLUMN "profileId",
ADD COLUMN     "userId" TEXT NOT NULL,
ADD CONSTRAINT "BookmarkedJob_pkey" PRIMARY KEY ("userId", "jobPostId");

-- AddForeignKey
ALTER TABLE "BookmarkedJob" ADD CONSTRAINT "BookmarkedJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
