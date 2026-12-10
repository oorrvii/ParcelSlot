import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { toErrorResponse } from "@/lib/errors";
import { assertCan } from "@/lib/permissions";
import { RESIDENT_TEMPLATE_CSV } from "@/server/domain/resident-import";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await getAuthContext();
    assertCan(ctx.role, "society:manage");
    return new Response(RESIDENT_TEMPLATE_CSV, {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="residents-template.csv"' },
    });
  } catch (e) {
    const { status, body } = toErrorResponse(e);
    return NextResponse.json(body, { status });
  }
}
