-- AlterTable: Add operatorId to Station
ALTER TABLE "Station" ADD COLUMN "operatorId" TEXT;

-- CreateIndex: Index on operatorId
CREATE INDEX "Station_operatorId_idx" ON "Station"("operatorId");

-- AddForeignKey
ALTER TABLE "Station" ADD CONSTRAINT "Station_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
