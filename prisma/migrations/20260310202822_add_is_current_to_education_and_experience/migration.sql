-- AlterTable
ALTER TABLE "Education" ADD COLUMN     "isCurrent" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Experience" ADD COLUMN     "isCurrent" BOOLEAN NOT NULL DEFAULT false;
