import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";

export const sessionName = "baks-cloud";
export const lifetime = 7 * 86400;

export function cloudKey() {
  const value = process.env.BAKS_ACCESS_KEY?.trim();
  return value && value.length >= 32 ? value : null;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function signIn(input: string) {
  const key = cloudKey();
  if (!key || !timingSafeEqual(digest(input), digest(key))) return null;
  return new SignJWT({}).setProtectedHeader({ alg: "HS256" })
    .setSubject("household").setAudience("baks").setIssuedAt().setExpirationTime("7d")
    .sign(digest("baks-session:" + key));
}

export async function authenticated() {
  const key = cloudKey();
  const token = (await cookies()).get(sessionName)?.value;
  if (!key || !token) return false;
  try {
    await jwtVerify(token, digest("baks-session:" + key), {
      algorithms: ["HS256"], audience: "baks", subject: "household", requiredClaims: ["exp"],
    });
    return true;
  } catch {
    return false;
  }
}
