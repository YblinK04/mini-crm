-- AlterTable
ALTER TABLE "activity_logs" ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'NOTE';

-- CreateIndex
CREATE INDEX "activity_logs_deal_id_type_idx" ON "activity_logs"("deal_id", "type");
