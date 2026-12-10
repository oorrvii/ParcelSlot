import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { toErrorResponse } from "@/lib/errors";
import { getSlotAvailability } from "@/server/services/scheduling";

export const dynamic = "force-dynamic";

function parseDay(value: string | null): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function GET(req: Request, { params }: { params: Promise<{ parcelId: string }> }) {
  try {
    const ctx = await getAuthContext();
    const { parcelId } = await params;
    const url = new URL(req.url);
    const slots = await getSlotAvailability(ctx, parcelId, {
      from: parseDay(url.searchParams.get("from")),
      to: parseDay(url.searchParams.get("to")),
    });
    return NextResponse.json({ slots });
  } catch (e) {
    const { status, body } = toErrorResponse(e);
    return NextResponse.json(body, { status });
  }
}
