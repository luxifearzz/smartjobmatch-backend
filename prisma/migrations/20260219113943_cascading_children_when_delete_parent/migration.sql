-- DropForeignKey
ALTER TABLE "public"."JobEducationRequirement" DROP CONSTRAINT "JobEducationRequirement_jobPostId_fkey";

-- DropForeignKey
ALTER TABLE "public"."JobRequirement" DROP CONSTRAINT "JobRequirement_jobPostId_fkey";

-- AddForeignKey
ALTER TABLE "JobRequirement" ADD CONSTRAINT "JobRequirement_jobPostId_fkey" FOREIGN KEY ("jobPostId") REFERENCES "JobPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobEducationRequirement" ADD CONSTRAINT "JobEducationRequirement_jobPostId_fkey" FOREIGN KEY ("jobPostId") REFERENCES "JobPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
