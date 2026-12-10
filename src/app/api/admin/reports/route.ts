import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { toCsv } from "@/lib/csv";
import { toErrorResponse } from "@/lib/errors";
import { getParcelExportRows, getReport } from "@/server/services/analytics";

export const dynamic = "force-dynamic";

const ALLOWED = [7, 14, 30];

export async function GET(req: Request) {
  try {
    const ctx = await getAuthContext();
    const url = new URL(req.url);
    const requested = Number(url.searchParams.get("days"));
    const days = ALLOWED.includes(requested) ? requested : 7;
    const format = url.searchParams.get("format");

    if (format === "csv") {
      const r = await getReport(ctx, days);
      const csv = toCsv(["date", "received", "delivered", "failed"], r.keys.map((k, i) => [k, r.received[i] ?? 0, r.delivered[i] ?? 0, r.failed[i] ?? 0]));
      return new Response(csv, {
        headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="parcelslot-daily-${days}d.csv"` },
      });
    }

    if (format === "parcels") {
      const rows = await getParcelExportRows(ctx, days);
      const csv = toCsv(["parcel", "received_at_utc", "carrier", "tracking_number", "category", "status", "flat"], rows);
      return new Response(csv, {
        headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="parcelslot-parcels-${days}d.csv"` },
      });
    }

    return NextResponse.json(await getReport(ctx, days));
  } catch (e) {
    const { status, body } = toErrorResponse(e);
    return NextResponse.json(body, { status });
  }
}
