import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { toErrorResponse } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await getAuthContext();
    return NextResponse.json({
      user: { id: ctx.userId, name: ctx.userName, email: ctx.email },
      society: { id: ctx.societyId, name: ctx.societyName },
      role: ctx.role,
      flatId: ctx.flatId,
    });
  } catch (e) {
    const { status, body } = toErrorResponse(e);
    return NextResponse.json(body, { status });
  }
}
