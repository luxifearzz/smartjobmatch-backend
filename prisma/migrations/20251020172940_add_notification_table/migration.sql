/*
  Warnings:

  - You are about to drop the column `degree` on the `Education` table. All the data in the column will be lost.
  - You are about to drop the `MatchResult` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `degreeLevelId` to the `Education` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_APPLICATION', 'APPLICATION_STATUS_UPDATE', 'NEW_JOB_MATCH');

-- DropForeignKey
ALTER TABLE "public"."MatchResult" DROP CONSTRAINT "MatchResult_jobPostId_fkey";

-- DropForeignKey
ALTER TABLE "public"."MatchResult" DROP CONSTRAINT "MatchResult_profileId_fkey";

-- AlterTable
ALTER TABLE "Education" DROP COLUMN "degree",
ADD COLUMN     "degreeLevelId" TEXT NOT NULL;

-- DropTable
DROP TABLE "public"."MatchResult";

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "type" "NotificationType" NOT NULL,
    "linkUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recipientId" TEXT NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Education" ADD CONSTRAINT "Education_degreeLevelId_fkey" FOREIGN KEY ("degreeLevelId") REFERENCES "DegreeLevel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
