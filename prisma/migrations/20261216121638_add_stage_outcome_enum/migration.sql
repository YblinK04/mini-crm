/*
  Warnings:

  - The `outcome` column on the `stages` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "StageOutcome" AS ENUM ('NONE', 'WON', 'LOST');

-- AlterTable
ALTER TABLE "stages" DROP COLUMN "outcome",
ADD COLUMN     "outcome" "StageOutcome" NOT NULL DEFAULT 'NONE';
