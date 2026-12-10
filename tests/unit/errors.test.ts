import { describe, expect, it, vi } from "vitest";
import { AppError, toErrorResponse } from "@/lib/errors";

describe("toErrorResponse", () => {
  it("maps AppError codes to HTTP statuses and messages", () => {
    const { status, body } = toErrorResponse(new AppError("SLOT_FULL"));
    expect(status).toBe(409);
    expect(body.error.code).toBe("SLOT_FULL");
    expect(body.error.message.length).toBeGreaterThan(0);
  });

  it("uses 401 for UNAUTHENTICATED, 403 for FORBIDDEN, 404 for NOT_FOUND", () => {
    expect(toErrorResponse(new AppError("UNAUTHENTICATED")).status).toBe(401);
    expect(toErrorResponse(new AppError("FORBIDDEN")).status).toBe(403);
    expect(toErrorResponse(new AppError("NOT_FOUND")).status).toBe(404);
  });

  it("hides internals of unknown errors", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { status, body } = toErrorResponse(new Error("password authentication failed for user db_admin"));
    expect(status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(body)).not.toContain("db_admin");
    spy.mockRestore();
  });
});
