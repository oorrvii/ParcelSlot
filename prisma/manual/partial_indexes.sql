-- Prisma cannot express partial unique indexes. Applied via a --create-only migration (see README).

-- A parcel may have at most one ACTIVE booking.
CREATE UNIQUE INDEX "SlotBooking_one_active_per_parcel"
  ON "SlotBooking" ("parcelId")
  WHERE "status" = 'ACTIVE';

-- Tracking numbers are unique per society when present.
CREATE UNIQUE INDEX "Parcel_tracking_unique_per_society"
  ON "Parcel" ("societyId", "trackingNumber")
  WHERE "trackingNumber" IS NOT NULL;
