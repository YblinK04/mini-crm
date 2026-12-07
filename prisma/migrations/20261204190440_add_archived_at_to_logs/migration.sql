-- AlterTable
ALTER TABLE "activity_logs" ADD COLUMN     "archived_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "archived_at" TIMESTAMP(3);
