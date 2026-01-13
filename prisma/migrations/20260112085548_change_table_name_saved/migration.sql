/*
  Warnings:

  - You are about to drop the `SavedJob` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."SavedJob" DROP CONSTRAINT "SavedJob_jobPostId_fkey";

-- DropForeignKey
ALTER TABLE "public"."SavedJob" DROP CONSTRAINT "SavedJob_profileId_fkey";

-- DropTable
DROP TABLE "public"."SavedJob";

-- CreateTable
CREATE TABLE "BookmarkedJob" (
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "profileId" TEXT NOT NULL,
    "jobPostId" TEXT NOT NULL,

    CONSTRAINT "BookmarkedJob_pkey" PRIMARY KEY ("profileId","jobPostId")
);

-- AddForeignKey
ALTER TABLE "BookmarkedJob" ADD CONSTRAINT "BookmarkedJob_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookmarkedJob" ADD CONSTRAINT "BookmarkedJob_jobPostId_fkey" FOREIGN KEY ("jobPostId") REFERENCES "JobPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
