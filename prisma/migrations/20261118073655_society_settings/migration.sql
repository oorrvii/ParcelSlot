-- AlterTable
ALTER TABLE "Society" ADD COLUMN     "bookingCutoffMinutes" INTEGER NOT NULL DEFAULT 120,
ADD COLUMN     "defaultSlotCapacity" INTEGER NOT NULL DEFAULT 8;
