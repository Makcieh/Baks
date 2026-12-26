import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { authenticated, cloudKey, lifetime, sessionName, signIn } from "@/lib/cloud-session";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    configured: isDatabaseConfigured(), enabled: Boolean(cloudKey()), connected: await authenticated(),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (request.headers.get("x-baks-session") !== "1" || request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const logout = body?.action === "logout";
  if (!logout && (!isDatabaseConfigured() || !cloudKey())) {
    return NextResponse.json({ error: "Cloud access is disabled." }, { status: 503 });
  }
  const token = !logout && typeof body?.key === "string" ? await signIn(body.key) : null;
  if (!logout && !token) return NextResponse.json({ error: "Invalid household key." }, { status: 401 });
  const response = NextResponse.json({ connected: !logout }, { headers: { "Cache-Control": "no-store" } });
  const url = new URL(request.url);
  response.cookies.set(sessionName, token ?? "", {
    httpOnly: true, sameSite: "strict", path: "/api", maxAge: logout ? 0 : lifetime,
    secure: url.protocol === "https:" || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
  });
  return response;
}
