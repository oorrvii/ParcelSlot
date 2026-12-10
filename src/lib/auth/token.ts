// Edge-safe (used by middleware): no next/headers import here.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "parcelslot_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export type SessionPayload = { userId: string; membershipId: string | null };

function getKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16 || secret === "replace-me") {
    throw new Error("AUTH_SECRET is missing or too short. Set it in .env (at least 16 random characters).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ mid: payload.membershipId ?? "" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  const key = getKey();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.mid !== "string") return null;
    return { userId: payload.sub, membershipId: payload.mid === "" ? null : payload.mid };
  } catch {
    return null;
  }
}
