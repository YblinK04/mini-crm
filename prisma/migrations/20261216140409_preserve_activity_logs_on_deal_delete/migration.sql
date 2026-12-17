-- AlterTable
ALTER TABLE "activity_logs" ALTER COLUMN "deal_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "documents" ALTER COLUMN "deal_id" DROP NOT NULL;
