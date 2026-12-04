-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "pipeline_id" TEXT;

-- CreateIndex
CREATE INDEX "audit_logs_pipeline_id_created_at_idx" ON "audit_logs"("pipeline_id", "created_at");
