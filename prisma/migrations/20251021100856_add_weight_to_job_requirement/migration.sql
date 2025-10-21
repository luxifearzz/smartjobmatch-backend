-- AlterTable
ALTER TABLE "JobPost" ADD COLUMN     "educationWeight" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "experienceWeight" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "skillWeight" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "ProfileSkill" ADD COLUMN     "isSearchable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "resumeText" TEXT;
