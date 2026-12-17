-- AlterTable
ALTER TABLE "activity_logs" ADD COLUMN     "pipeline_id" TEXT;

-- CreateIndex
CREATE INDEX "activity_logs_pipeline_id_created_at_idx" ON "activity_logs"("pipeline_id", "created_at");

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE SET NULL ON UPDATE CASCADE;
