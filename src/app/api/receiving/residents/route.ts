import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { toErrorResponse } from "@/lib/errors";
import { searchResidents } from "@/server/services/parcels";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await getAuthContext();
    const query = new URL(req.url).searchParams.get("query") ?? "";
    const residents = await searchResidents(ctx, query);
    return NextResponse.json({ residents });
  } catch (e) {
    const { status, body } = toErrorResponse(e);
    return NextResponse.json(body, { status });
  }
}
