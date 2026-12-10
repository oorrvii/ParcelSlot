import type { ParcelStatus } from "@prisma/client";

export type ParcelRow = {
  id: string;
  carrierName: string;
  trackingNumber: string | null;
  status: ParcelStatus;
  receivedAt: Date;
  flatLabel: string;
  residentName: string;
};
